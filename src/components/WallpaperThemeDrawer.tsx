import React from 'react';
import { Check, ImagePlus, X } from 'lucide-react';
import { WALLPAPER_PRESETS } from '../constants';
import type { UserThemeConfig } from '../hooks/useAdaptiveTheme';

interface WallpaperThemeDrawerProps {
  open: boolean;
  memberName: string;
  config: UserThemeConfig;
  effectiveMode: 'light' | 'dark';
  extracting: boolean;
  onClose: () => void;
  onSelectPreset: (id: string) => void;
  onUploadFile: (file: File) => void;
  onSetModeOverride: (m: 'auto' | 'light' | 'dark') => void;
  onSetDimPercent: (v: number) => void;
  onSetBlurPx: (v: number) => void;
  onSetCustomAccent: (hex: string) => void;
  autoNightEnabled: boolean;
  nightStartHour: number;
  nightPreview: boolean;
  isStarryNight: boolean;
  onSetAutoNightEnabled: (val: boolean) => void;
  onSetNightStartHour: (hour: number) => void;
  onToggleNightPreview: () => void;
}

const ACCENT_SWATCHES = ['#4c6d63', '#5a7ea8', '#a16b6f', '#b88b5a', '#6d7599', '#6e8c70', '#c4816b'];

export const WallpaperThemeDrawer: React.FC<WallpaperThemeDrawerProps> = ({
  open,
  memberName,
  config,
  effectiveMode,
  extracting,
  onClose,
  onSelectPreset,
  onUploadFile,
  onSetModeOverride,
  onSetDimPercent,
  onSetBlurPx,
  onSetCustomAccent,
  autoNightEnabled,
  nightStartHour,
  nightPreview,
  isStarryNight,
  onSetAutoNightEnabled,
  onSetNightStartHour,
  onToggleNightPreview,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:justify-end bg-black/45 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <aside
        className="surface-strong relative z-10 flex max-h-[90vh] sm:h-full sm:max-h-screen w-full sm:max-w-[420px] flex-col rounded-t-3xl sm:rounded-none sm:rounded-l-3xl overflow-hidden"
        style={{ borderLeft: '1px solid var(--app-border)' }}
      >
        <div
          className="flex items-center justify-between px-5 pb-4 pt-4"
          style={{
            paddingTop: 'max(1rem, env(safe-area-inset-top, 16px))',
            borderBottom: '1px solid var(--app-border)',
          }}
        >
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight">Фон і палітра</h2>
            <p className="text-xs text-[var(--app-ink-muted)]">
              Персонально для {memberName} · кольори підлаштовуються під фото
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Закрити"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl cursor-pointer"
            style={{ backgroundColor: 'var(--app-surface-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="soft-scroll flex-1 overflow-y-auto p-5 space-y-6">
          {/* Upload from gallery */}
          <div>
            <div className="mb-2 text-xs font-medium text-[var(--app-ink-muted)]">Своє фото з галереї</div>
            <label
              className="flex min-h-[72px] w-full cursor-pointer items-center justify-between gap-3 rounded-2xl p-4 transition-colors"
              style={{
                backgroundColor: config.customImageUrl ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
                border: '1px dashed var(--app-border-strong)',
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl overflow-hidden"
                  style={{ backgroundColor: 'var(--app-surface-strong)' }}
                >
                  {config.customImageUrl ? (
                    <img src={config.customImageUrl} alt="Обране фото" className="h-full w-full object-cover" />
                  ) : (
                    <ImagePlus className="h-5 w-5" style={{ color: 'var(--app-accent)' }} />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">
                    {extracting ? 'Аналізуємо кольори...' : config.customImageUrl ? 'Змінити власне фото' : 'Обрати з галереї'}
                  </div>
                  <div className="text-xs text-[var(--app-ink-muted)]">
                    Автоматично підберемо акцент і світлий/темний текст
                  </div>
                </div>
              </div>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadFile(file);
                }}
              />
            </label>
          </div>

          {/* Preset gallery */}
          <div>
            <div className="mb-2.5 text-xs font-medium text-[var(--app-ink-muted)]">Готові фони</div>
            <div className="grid grid-cols-2 gap-2.5">
              {WALLPAPER_PRESETS.map((preset) => {
                const selected = !config.customImageUrl && config.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectPreset(preset.id)}
                    className="group relative overflow-hidden rounded-2xl text-left cursor-pointer"
                    style={{
                      border: selected ? '2px solid var(--app-accent)' : '1px solid var(--app-border)',
                    }}
                  >
                    <div
                      className="h-24 w-full"
                      style={{
                        backgroundImage: preset.kind === 'gradient' ? preset.gradient : undefined,
                        backgroundColor: preset.bgHex,
                      }}
                    >
                      {preset.kind === 'image' && preset.src && (
                        <img
                          src={preset.src}
                          alt={preset.label}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="p-2.5" style={{ backgroundColor: 'var(--app-surface-strong)' }}>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold truncate">{preset.label}</span>
                        {selected && <Check className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--app-accent)' }} />}
                      </div>
                      <div className="text-[11px] text-[var(--app-ink-muted)] truncate">{preset.note}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mode switch */}
          <div>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--app-ink-muted)]">Тема інтерфейсу</span>
              <span className="text-[var(--app-ink-muted)]">Зараз: {effectiveMode === 'dark' ? 'темна' : 'світла'}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl p-1" style={{ backgroundColor: 'var(--app-surface-muted)' }}>
              {[
                { id: 'auto', label: 'Авто під фон' },
                { id: 'light', label: 'Світла' },
                { id: 'dark', label: 'Темна' },
              ].map((opt) => {
                const active = config.modeOverride === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSetModeOverride(opt.id as 'auto' | 'light' | 'dark')}
                    className="min-h-[38px] rounded-lg px-2 text-xs font-medium whitespace-nowrap cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--app-surface-strong)' : 'transparent',
                      color: active ? 'var(--app-ink)' : 'var(--app-ink-muted)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Starry Night Mode (auto from 20:00) */}
          <div
            className="rounded-2xl p-4 space-y-3"
            style={{
              backgroundColor: isStarryNight ? 'rgba(26, 36, 74, 0.55)' : 'var(--app-surface-muted)',
              border: isStarryNight ? '1px solid rgba(181, 195, 255, 0.45)' : '1px solid var(--app-border)',
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold">🌙 Зоряна нічна тема</div>
                <p className="mt-0.5 text-[11px] text-[var(--app-ink-muted)] leading-relaxed">
                  О {String(nightStartHour).padStart(2, '0')}:00 інтерфейс автоматично темніє з мерехтливими зірками до ранку.
                </p>
              </div>
              <label className="relative inline-flex cursor-pointer items-center shrink-0">
                <input
                  type="checkbox"
                  checked={autoNightEnabled}
                  onChange={(e) => onSetAutoNightEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[var(--app-accent)] cursor-pointer"
                />
              </label>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <label className="flex items-center gap-2 text-[var(--app-ink-muted)]">
                <span>Вмикати о:</span>
                <select
                  value={nightStartHour}
                  onChange={(e) => onSetNightStartHour(Number(e.target.value))}
                  className="rounded-lg px-2 py-1 text-xs font-mono-num outline-none cursor-pointer"
                  style={{
                    backgroundColor: 'var(--app-surface-strong)',
                    border: '1px solid var(--app-border)',
                    color: 'var(--app-ink)',
                  }}
                >
                  {[18, 19, 20, 21, 22, 23].map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')}:00
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={onToggleNightPreview}
                className="min-h-[34px] rounded-xl px-3 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: nightPreview ? 'var(--app-accent)' : 'var(--app-surface-strong)',
                  color: nightPreview ? 'var(--app-accent-ink)' : 'var(--app-ink)',
                  border: '1px solid var(--app-border)',
                }}
              >
                {nightPreview ? 'Вимкнути тест' : 'Спробувати зараз'}
              </button>
            </div>
          </div>

          {/* Accent fine-tuning */}
          <div>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--app-ink-muted)]">Акцентний колір</span>
              <span className="font-mono-num text-[11px] text-[var(--app-ink-muted)]">{config.accentHex}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onSetCustomAccent(hex)}
                  aria-label={`Колір ${hex}`}
                  className="h-9 w-9 rounded-full cursor-pointer transition-transform hover:scale-105"
                  style={{
                    backgroundColor: hex,
                    outline: config.accentHex.toLowerCase() === hex.toLowerCase() ? '2px solid var(--app-ink)' : 'none',
                    outlineOffset: '2px',
                  }}
                />
              ))}
              <label
                className="inline-flex h-9 items-center rounded-full px-3 text-[11px] font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px solid var(--app-border)' }}
              >
                Свій
                <input
                  type="color"
                  value={config.accentHex}
                  onChange={(e) => onSetCustomAccent(e.target.value)}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {/* Scrim & Blur */}
          <div className="space-y-4">
            <label className="block">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--app-ink-muted)]">Приглушення фону</span>
                <span className="font-mono-num text-[var(--app-ink-muted)]">{config.dimPercent}%</span>
              </div>
              <input
                type="range"
                min={14}
                max={74}
                value={config.dimPercent}
                onChange={(e) => onSetDimPercent(Number(e.target.value))}
                className="theme-slider w-full cursor-pointer"
              />
            </label>

            <label className="block">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--app-ink-muted)]">Мʼякість скла карток</span>
                <span className="font-mono-num text-[var(--app-ink-muted)]">{config.blurPx}px</span>
              </div>
              <input
                type="range"
                min={4}
                max={24}
                value={config.blurPx}
                onChange={(e) => onSetBlurPx(Number(e.target.value))}
                className="theme-slider w-full cursor-pointer"
              />
            </label>
          </div>
        </div>
      </aside>
    </div>
  );
};
