import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Eraser, Palette, Send, Smartphone, Trash2, Undo2 } from 'lucide-react';
import { formatRelativeTime } from '../constants';
import { updateNativeDrawingWidget } from '../lib/nativeBridge';
import type { MemberProfile, SharedDrawingState } from '../types';

interface DrawingBoardPanelProps {
  roomId: string;
  drawing?: SharedDrawingState;
  me: MemberProfile;
  friend: MemberProfile;
  onUpdateDrawing: (dataUrl: string | null) => void;
}

const BRUSH_COLORS = ['#1e2624', '#ffffff', '#e06c75', '#e5a95e', '#4c8c6f', '#5a7ea8', '#9b7ec4', '#f2a2b6'];
const BRUSH_SIZES = [3, 6, 12, 20];
const CANVAS_W = 640;
const CANVAS_H = 380;
const DRAWING_ENABLED_KEY = 'poruch_drawing_enabled_v1';

export const DrawingBoardPanel: React.FC<DrawingBoardPanelProps> = ({
  roomId,
  drawing,
  me,
  friend,
  onUpdateDrawing,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const lastAppliedAtRef = useRef<number>(0);

  const [color, setColor] = useState('#e06c75');
  const [size, setSize] = useState(6);
  const [eraser, setEraser] = useState(false);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [sentNotice, setSentNotice] = useState<string | null>(null);
  const [bgPaper, setBgPaper] = useState<'cream' | 'night'>('cream');
  const [enabled, setEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DRAWING_ENABLED_KEY) === '1';
    } catch {
      return false;
    }
  });

  const toggleEnabled = () => {
    setEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(DRAWING_ENABLED_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const fillBackground = useCallback((ctx: CanvasRenderingContext2D, mode: 'cream' | 'night') => {
    ctx.fillStyle = mode === 'night' ? '#13192b' : '#fffdf8';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }, []);

  const drawDataUrlToCanvas = useCallback((dataUrl: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
    };
    img.src = dataUrl;
  }, []);

  // Initialize canvas whenever the optional board is opened
  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (drawing?.dataUrl) {
      drawDataUrlToCanvas(drawing.dataUrl);
      lastAppliedAtRef.current = drawing.updatedAt;
    } else {
      fillBackground(ctx, bgPaper);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  // Apply incoming remote drawing updates cleanly without interrupting active strokes
  useEffect(() => {
    if (!drawing || isDrawingRef.current) return;
    if (drawing.updatedAt <= lastAppliedAtRef.current) return;
    lastAppliedAtRef.current = drawing.updatedAt;
    if (drawing.dataUrl) {
      drawDataUrlToCanvas(drawing.dataUrl);
      updateNativeDrawingWidget(drawing.dataUrl, window.location.origin, roomId);
    } else {
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) fillBackground(ctx, bgPaper);
    }
  }, [drawing, drawDataUrlToCanvas, fillBackground, bgPaper, roomId]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const pushUndoSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const snap = canvas.toDataURL('image/jpeg', 0.8);
      setUndoStack((prev) => [...prev.slice(-9), snap]);
    } catch {
      // ignore
    }
  };

  const exportCompact = (): string | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return canvas.toDataURL('image/jpeg', 0.78);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pushUndoSnapshot();
    isDrawingRef.current = true;
    const pt = getCanvasPoint(e);
    lastPointRef.current = pt;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, (eraser ? size * 1.8 : size) / 2, 0, Math.PI * 2);
    ctx.fillStyle = eraser ? (bgPaper === 'night' ? '#13192b' : '#fffdf8') : color;
    ctx.fill();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.strokeStyle = eraser ? (bgPaper === 'night' ? '#13192b' : '#fffdf8') : color;
    ctx.lineWidth = eraser ? size * 1.8 : size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    lastPointRef.current = pt;
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  const handleSendToFriend = () => {
    const url = exportCompact();
    if (!url) return;
    lastAppliedAtRef.current = Date.now();
    onUpdateDrawing(url);
    updateNativeDrawingWidget(url, window.location.origin, roomId);
    setSentNotice(`Малюнок надіслано на екран ${friend.name}!`);
    window.setTimeout(() => setSentNotice(null), 2600);
  };

  const handleUndo = () => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      drawDataUrlToCanvas(last);
      return prev.slice(0, -1);
    });
  };

  const handleClear = () => {
    pushUndoSnapshot();
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) fillBackground(ctx, bgPaper);
    onUpdateDrawing(null);
  };

  const handleTogglePaper = () => {
    const next = bgPaper === 'cream' ? 'night' : 'cream';
    setBgPaper(next);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) fillBackground(ctx, next);
  };

  const handleDownload = () => {
    const url = exportCompact();
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `poruch-drawing-${Date.now()}.jpg`;
    a.click();
  };

  const lastAuthorName =
    drawing?.updatedBy === me.id ? me.name : drawing?.updatedBy === friend.id ? friend.name : null;

  if (!enabled) {
    return (
      <div className="surface-panel rounded-3xl p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--app-accent-soft)', color: 'var(--app-accent)' }}
          >
            <Palette className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold">Малюнок на екранах</div>
            <div className="text-[11px] text-[var(--app-ink-muted)] truncate">
              За бажанням: малюйте одне одному та виводьте у віджет APK
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={toggleEnabled}
          className="btn-accent min-h-[38px] rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          Увімкнути
        </button>
      </div>
    );
  }

  return (
    <section className="surface-panel rounded-3xl p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Palette className="h-4 w-4 shrink-0" style={{ color: 'var(--app-accent)' }} />
          <div>
            <h3 className="font-display text-base font-bold tracking-tight">
              Малюнок на екранах
            </h3>
            <p className="text-[11px] text-[var(--app-ink-muted)]">
              {lastAuthorName && drawing?.updatedAt
                ? `Оновив(-ла) ${lastAuthorName} · ${formatRelativeTime(drawing.updatedAt)}`
                : 'Намалюй щось миле — зʼявиться у друга і у віджеті APK'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {sentNotice && (
            <span
              className="rounded-xl px-2.5 py-1 text-[11px] font-semibold"
              style={{ backgroundColor: 'var(--app-accent-soft)', color: 'var(--app-accent)' }}
            >
              {sentNotice}
            </span>
          )}
          <button
            type="button"
            onClick={toggleEnabled}
            className="min-h-[34px] rounded-xl px-2.5 text-[11px] font-medium text-[var(--app-ink-muted)] hover:text-[var(--app-ink)] cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px solid var(--app-border)' }}
          >
            Сховати
          </button>
        </div>
      </div>

      {/* Interactive touch canvas */}
      <div
        className="relative overflow-hidden rounded-2xl touch-none select-none"
        style={{ border: '1px solid var(--app-border-strong)' }}
      >
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="block w-full h-auto cursor-crosshair touch-none"
        />
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {BRUSH_COLORS.map((hex) => {
            const active = !eraser && color === hex;
            return (
              <button
                key={hex}
                type="button"
                onClick={() => {
                  setEraser(false);
                  setColor(hex);
                }}
                aria-label={`Колір ${hex}`}
                className="h-7 w-7 rounded-full cursor-pointer transition-transform active:scale-90"
                style={{
                  backgroundColor: hex,
                  border: hex === '#ffffff' ? '1px solid rgba(0,0,0,0.22)' : '1px solid transparent',
                  outline: active ? '2px solid var(--app-accent)' : 'none',
                  outlineOffset: '2px',
                }}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {BRUSH_SIZES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSize(s)}
              className="h-7 w-7 rounded-lg flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: size === s ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
                border: size === s ? '1px solid var(--app-accent)' : '1px solid var(--app-border)',
              }}
              aria-label={`Товщина ${s}`}
            >
              <span
                className="rounded-full"
                style={{
                  width: Math.min(14, s + 2),
                  height: Math.min(14, s + 2),
                  backgroundColor: 'var(--app-ink)',
                }}
              />
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2" style={{ borderTop: '1px solid var(--app-border)' }}>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setEraser((v) => !v)}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: eraser ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
              border: eraser ? '1px solid var(--app-accent)' : '1px solid var(--app-border)',
              color: 'var(--app-ink)',
            }}
          >
            <Eraser className="h-3.5 w-3.5" />
            Гумка
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 text-xs font-medium cursor-pointer disabled:opacity-40"
            style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px solid var(--app-border)' }}
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleTogglePaper}
            className="inline-flex min-h-[36px] items-center rounded-xl px-2.5 text-xs font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px solid var(--app-border)' }}
          >
            {bgPaper === 'cream' ? '🌙 Темний' : '☀️ Світлий'}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            aria-label="Зберегти малюнок"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl cursor-pointer"
            style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px solid var(--app-border)' }}
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            aria-label="Очистити полотно"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl text-[var(--app-ink-muted)] hover:text-[var(--app-ink)] cursor-pointer"
            style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px solid var(--app-border)' }}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleSendToFriend}
          className="btn-accent inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold cursor-pointer whitespace-nowrap"
        >
          <Send className="h-3.5 w-3.5" />
          Надіслати другу
        </button>
      </div>

      <div
        className="flex items-start gap-2 rounded-2xl px-3 py-2 text-[11px] text-[var(--app-ink-muted)] leading-relaxed"
        style={{ backgroundColor: 'var(--app-surface-muted)' }}
      >
        <Smartphone className="h-4 w-4 shrink-0 mt-0.5" style={{ color: 'var(--app-accent)' }} />
        <span>
          В Android APK можна винести <strong>віджет Poruch «Малюнок»</strong> прямо на робочий стіл телефону — малюнок друга оновлюватиметься на ньому автоматично.
        </span>
      </div>
    </section>
  );
};
