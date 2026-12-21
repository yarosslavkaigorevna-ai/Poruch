import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  Film,
  Music2,
  Pause,
  Play,
  Plus,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AMBIENT_TRACKS } from '../constants';
import type { MediaBurstEvent } from '../hooks/useFirebaseRoomSync';
import { AmbientAudioEngine } from '../lib/ambientAudio';
import type { MediaState, MemberProfile, PlaylistSource, PlaylistTrack } from '../types';

interface WatchTogetherPanelProps {
  media: MediaState;
  playlist: PlaylistTrack[];
  me: MemberProfile;
  friend: MemberProfile;
  lastBurst: MediaBurstEvent | null;
  onUpdateMedia: (patch: Partial<MediaState>) => void;
  onSendBurst: (emoji: string) => void;
  onAddPlaylistTrack: (title: string, artist: string, source: PlaylistSource, url: string) => PlaylistTrack;
  onDeletePlaylistTrack: (id: string) => void;
}

const BURST_EMOJIS = ['🤍', '✨', '😂', '😭', '🔥', '🍿'];

function extractYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    if (parsed.hostname.includes('youtu.be')) return parsed.pathname.slice(1).split('/')[0] || null;
    if (parsed.hostname.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v) return v;
      const m = parsed.pathname.match(/\/embed\/([^/?]+)/);
      if (m) return m[1];
    }
  } catch {
    return null;
  }
  return null;
}

function getSpotifyEmbedUrl(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl.trim());
    if (!u.hostname.includes('spotify.com')) return null;
    const match = u.pathname.match(/\/(?:intl-[a-z-]+\/)?(track|playlist|album|episode|show)\/([a-zA-Z0-9]+)/);
    if (!match) return null;
    return `https://open.spotify.com/embed/${match[1]}/${match[2]}?utm_source=generator&theme=0`;
  } catch {
    return null;
  }
}

function getTelegramEmbedUrl(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl.trim());
    if (!u.hostname.includes('t.me') && !u.hostname.includes('telegram.me')) return null;
    const match = u.pathname.match(/^\/([a-zA-Z0-9_]+)\/(\d+)$/);
    if (!match) return null;
    return `https://t.me/${match[1]}/${match[2]}?embed=1`;
  } catch {
    return null;
  }
}

function detectSource(url: string): PlaylistSource {
  const lower = url.toLowerCase();
  if (lower.includes('spotify.com')) return 'spotify';
  if (lower.includes('t.me/') || lower.includes('telegram.me/')) return 'telegram';
  return 'audio';
}

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export const WatchTogetherPanel: React.FC<WatchTogetherPanelProps> = ({
  media,
  playlist,
  me,
  friend,
  lastBurst,
  onUpdateMedia,
  onSendBurst,
  onAddPlaylistTrack,
  onDeletePlaylistTrack,
}) => {
  const engineRef = useRef<AmbientAudioEngine | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localAudioRef = useRef<HTMLAudioElement | null>(null);

  const [volume, setVolume] = useState(0.5);
  const [muted, setMuted] = useState(false);
  const [localQueue, setLocalQueue] = useState<Array<{ id: string; name: string; url: string; type: 'music' | 'video' }>>([]);
  const [activeLocalId, setActiveLocalId] = useState<string | null>(null);

  const [urlDraft, setUrlDraft] = useState(media.videoUrl);
  const [titleDraft, setTitleDraft] = useState(media.videoTitle);

  // Add to Spotify / Telegram / Audio playlist form
  const [plUrl, setPlUrl] = useState('');
  const [plTitle, setPlTitle] = useState('');
  const [plArtist, setPlArtist] = useState('');
  const [plError, setPlError] = useState<string | null>(null);

  const [displaySec, setDisplaySec] = useState(media.positionSec);
  const [bursts, setBursts] = useState<Array<{ id: string; emoji: string; left: number }>>([]);

  const activeAmbient = useMemo(
    () => AMBIENT_TRACKS.find((t) => t.id === media.trackId) || AMBIENT_TRACKS[0],
    [media.trackId]
  );

  const activePlaylistItem = useMemo(
    () => (media.activePlaylistItemId ? playlist.find((t) => t.id === media.activePlaylistItemId) || null : null),
    [playlist, media.activePlaylistItemId]
  );

  const activeLocal = useMemo(
    () => (activeLocalId ? localQueue.find((l) => l.id === activeLocalId) || null : null),
    [localQueue, activeLocalId]
  );

  const ytId = useMemo(() => (media.videoUrl ? extractYouTubeId(media.videoUrl) : null), [media.videoUrl]);
  const spotifyEmbed = useMemo(
    () => (activePlaylistItem?.source === 'spotify' ? getSpotifyEmbedUrl(activePlaylistItem.url) : null),
    [activePlaylistItem]
  );
  const telegramEmbed = useMemo(
    () => (activePlaylistItem?.source === 'telegram' ? getTelegramEmbedUrl(activePlaylistItem.url) : null),
    [activePlaylistItem]
  );

  const usingExternalMusic = media.mode === 'music' && !activeLocal && Boolean(activePlaylistItem);

  // Keep displayed clock synced
  useEffect(() => {
    const compute = () => {
      if (!media.isPlaying) {
        setDisplaySec(media.positionSec);
        return;
      }
      const elapsed = Math.max(0, (Date.now() - media.updatedAt) / 1000);
      const next = media.positionSec + elapsed;
      setDisplaySec(media.mode === 'music' && !usingExternalMusic ? next % activeAmbient.durationSec : next);
    };
    compute();
    const timer = window.setInterval(compute, 500);
    return () => window.clearInterval(timer);
  }, [media.isPlaying, media.positionSec, media.updatedAt, media.mode, activeAmbient.durationSec, usingExternalMusic]);

  // Ambient Web Audio engine lifecycle
  useEffect(() => {
    if (!engineRef.current) engineRef.current = new AmbientAudioEngine();
    const engine = engineRef.current;
    engine.setVolume(muted ? 0 : volume);

    if (media.mode === 'music' && !activeLocal && !activePlaylistItem && media.isPlaying) {
      engine.play(activeAmbient);
    } else {
      engine.stop();
    }
  }, [media.mode, media.isPlaying, activeAmbient, volume, muted, activeLocal, activePlaylistItem]);

  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
    };
  }, []);

  // Sync HTML5 local/direct audio & video elements
  useEffect(() => {
    const el = media.mode === 'video' ? localVideoRef.current : localAudioRef.current;
    if (!el) return;
    el.volume = muted ? 0 : volume;
    const expected = media.isPlaying
      ? media.positionSec + Math.max(0, (Date.now() - media.updatedAt) / 1000)
      : media.positionSec;
    if (Math.abs(el.currentTime - expected) > 1.8 && Number.isFinite(expected)) {
      el.currentTime = expected;
    }
    if (media.isPlaying) el.play().catch(() => {});
    else el.pause();
  }, [media.isPlaying, media.positionSec, media.updatedAt, media.mode, activeLocal, activePlaylistItem, volume, muted]);

  // Live reaction bursts
  useEffect(() => {
    if (!lastBurst) return;
    const item = {
      id: lastBurst.burstId,
      emoji: lastBurst.emoji,
      left: 16 + Math.random() * 68,
    };
    setBursts((prev) => [...prev.slice(-8), item]);
    const t = window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== item.id));
    }, 1800);
    return () => window.clearTimeout(t);
  }, [lastBurst]);

  const handleTogglePlay = () => {
    onUpdateMedia({
      isPlaying: !media.isPlaying,
      positionSec: displaySec,
    });
  };

  const handleSeek = (sec: number) => {
    setDisplaySec(sec);
    onUpdateMedia({ positionSec: sec });
  };

  const handleLocalFiles = (e: React.ChangeEvent<HTMLInputElement>, targetMode: 'music' | 'video') => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const added = files.map((file) => ({
      id: `loc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: file.name.replace(/\.[^.]+$/, ''),
      url: URL.createObjectURL(file),
      type: targetMode,
    }));
    setLocalQueue((prev) => [...added, ...prev]);
    setActiveLocalId(added[0].id);
    onUpdateMedia({
      mode: targetMode,
      activePlaylistItemId: null,
      videoTitle: added[0].name,
      isPlaying: false,
      positionSec: 0,
    });
    e.target.value = '';
  };

  const applyVideoUrl = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveLocalId(null);
    onUpdateMedia({
      mode: 'video',
      videoUrl: urlDraft.trim(),
      videoTitle: titleDraft.trim() || 'Спільний перегляд',
      positionSec: 0,
      isPlaying: false,
    });
  };

  const handleAddPlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    setPlError(null);
    const raw = plUrl.trim();
    if (!/^https?:\/\//i.test(raw)) {
      setPlError('Встав повне посилання, яке починається з https:// (Spotify, Telegram або MP3).');
      return;
    }
    const source = detectSource(raw);
    const defaultTitle =
      source === 'spotify'
        ? 'Плейлист / трек Spotify'
        : source === 'telegram'
        ? 'Аудіо / пост Telegram'
        : 'Аудіотрек';
    const created = onAddPlaylistTrack(plTitle.trim() || defaultTitle, plArtist.trim(), source, raw);
    setActiveLocalId(null);
    onUpdateMedia({ mode: 'music', activePlaylistItemId: created.id, isPlaying: false, positionSec: 0 });
    setPlUrl('');
    setPlTitle('');
    setPlArtist('');
  };

  const updatedByName = media.updatedBy === me.id ? me.name : friend.name;

  return (
    <section className="surface-panel rounded-3xl p-4 sm:p-6">
      {/* Header & mode switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">Разом</h2>
          <div className="mt-0.5 text-xs text-[var(--app-ink-muted)]">
            Спільна музика (Spotify, Telegram, свої треки) і фільми · керував(-ла) {updatedByName}
          </div>
        </div>

        <div
          className="inline-flex items-center gap-1 rounded-xl p-1"
          style={{ backgroundColor: 'var(--app-surface-muted)' }}
        >
          <button
            onClick={() => onUpdateMedia({ mode: 'music', isPlaying: false, positionSec: 0 })}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer"
            style={{
              backgroundColor: media.mode === 'music' ? 'var(--app-surface-strong)' : 'transparent',
              color: media.mode === 'music' ? 'var(--app-ink)' : 'var(--app-ink-muted)',
            }}
          >
            <Music2 className="h-3.5 w-3.5" />
            Музика
          </button>
          <button
            onClick={() => onUpdateMedia({ mode: 'video', isPlaying: false, positionSec: 0 })}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer"
            style={{
              backgroundColor: media.mode === 'video' ? 'var(--app-surface-strong)' : 'transparent',
              color: media.mode === 'video' ? 'var(--app-ink)' : 'var(--app-ink-muted)',
            }}
          >
            <Film className="h-3.5 w-3.5" />
            Фільм
          </button>
        </div>
      </div>

      {/* Main viewport */}
      <div
        className="relative overflow-hidden rounded-2xl p-5 sm:p-6 min-h-[250px] flex flex-col justify-between"
        style={{
          background:
            media.mode === 'music'
              ? `radial-gradient(circle at 20% 20%, ${activeAmbient.moodColor}44, transparent 58%), var(--app-surface-muted)`
              : '#111514',
          border: '1px solid var(--app-border)',
        }}
      >
        {/* Floating reaction bursts */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
          {bursts.map((b) => (
            <span
              key={b.id}
              className="animate-float-up absolute bottom-8 text-3xl"
              style={{ left: `${b.left}%` }}
            >
              {b.emoji}
            </span>
          ))}
        </div>

        {media.mode === 'music' ? (
          activePlaylistItem && !activeLocal ? (
            <div className="relative z-10 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-[var(--app-ink-muted)]">
                    {activePlaylistItem.source === 'spotify'
                      ? 'Spotify плейлист / трек'
                      : activePlaylistItem.source === 'telegram'
                      ? 'Telegram музика / пост'
                      : 'Пряме аудіопосилання'}
                    {' · додав(-ла) '}
                    {activePlaylistItem.addedBy === me.id ? me.name : friend.name}
                  </div>
                  <h3 className="mt-1 font-display text-xl sm:text-2xl font-bold tracking-tight">
                    {activePlaylistItem.title}
                  </h3>
                  {activePlaylistItem.artist && (
                    <div className="text-xs text-[var(--app-ink-muted)]">{activePlaylistItem.artist}</div>
                  )}
                </div>
                <a
                  href={activePlaylistItem.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--app-surface-strong)',
                    border: '1px solid var(--app-border)',
                    color: 'var(--app-ink)',
                  }}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Відкрити оригінал
                </a>
              </div>

              {spotifyEmbed ? (
                <iframe
                  title={activePlaylistItem.title}
                  src={spotifyEmbed}
                  width="100%"
                  height="352"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  loading="lazy"
                  className="w-full rounded-2xl border-0"
                />
              ) : telegramEmbed ? (
                <div className="space-y-3">
                  <iframe
                    title={activePlaylistItem.title}
                    src={telegramEmbed}
                    width="100%"
                    height="240"
                    className="w-full rounded-2xl border-0 bg-white/95"
                  />
                  <p className="text-[11px] text-[var(--app-ink-muted)]">
                    Публічні пости каналів Telegram відтворюються прямо тут. Для приватних чатів або плейлистів відкрий посилання в Telegram або завантаж MP3-файли з папки Telegram нижче.
                  </p>
                </div>
              ) : activePlaylistItem.source === 'telegram' ? (
                <div
                  className="rounded-2xl p-5 text-sm space-y-2"
                  style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-border)' }}
                >
                  <div className="font-semibold">Посилання Telegram збережено у спільному плейлисті</div>
                  <p className="text-xs text-[var(--app-ink-muted)] leading-relaxed">
                    Через обмеження приватності Telegram не дозволяє вбудовувати приватні чати в браузері. Ви можете відкрити це посилання одним кліком або завантажити треки з телефону кнопкою «Файли з Telegram / MP3».
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <audio ref={localAudioRef} src={activePlaylistItem.url} controls className="w-full" />
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-xs text-[var(--app-ink-muted)]">
                    {activeLocal ? 'Аудіо з пристрою (Telegram / памʼять)' : `Атмосферний ефір · ${activeAmbient.bpmLabel} · працює офлайн`}
                  </div>
                  <h3 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
                    {activeLocal ? activeLocal.name : activeAmbient.title}
                  </h3>
                  <p className="mt-1 text-sm text-[var(--app-ink-muted)]">
                    {activeLocal
                      ? 'Старт і пауза синхронізуються між вами'
                      : activeAmbient.subtitle}
                  </p>
                </div>
                <label
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--app-surface-strong)',
                    border: '1px solid var(--app-border)',
                    color: 'var(--app-ink)',
                  }}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Файли з Telegram / MP3
                  <input
                    type="file"
                    accept="audio/*"
                    multiple
                    className="hidden"
                    onChange={(e) => handleLocalFiles(e, 'music')}
                  />
                </label>
              </div>

              {activeLocal && (
                <audio ref={localAudioRef} src={activeLocal.url} className="hidden" />
              )}

              <div className="relative z-10 my-6 flex items-end gap-1.5 h-10">
                {Array.from({ length: 24 }).map((_, i) => {
                  const base = 10 + ((i * 19) % 26);
                  return (
                    <div
                      key={i}
                      className="flex-1 rounded-full transition-opacity duration-300"
                      style={{
                        height: media.isPlaying ? `${base + Math.sin(displaySec * 2 + i) * 6}px` : '8px',
                        backgroundColor: activeAmbient.moodColor,
                        opacity: media.isPlaying ? 0.78 : 0.35,
                      }}
                    />
                  );
                })}
              </div>

              <div className="relative z-10 space-y-3">
                <div className="flex items-center gap-3 text-xs font-mono-num text-[var(--app-ink-muted)]">
                  <span className="w-10">{formatSec(displaySec)}</span>
                  <input
                    type="range"
                    min={0}
                    max={activeAmbient.durationSec}
                    value={Math.min(displaySec, activeAmbient.durationSec)}
                    onChange={(e) => handleSeek(Number(e.target.value))}
                    className="theme-slider flex-1 cursor-pointer"
                  />
                  <span className="w-10 text-right">{formatSec(activeAmbient.durationSec)}</span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    onClick={handleTogglePlay}
                    className="btn-accent inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-5 text-sm font-semibold cursor-pointer"
                  >
                    {media.isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    {media.isPlaying ? 'Пауза для обох' : 'Увімкнути разом'}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setMuted((m) => !m)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl cursor-pointer"
                      style={{ backgroundColor: 'var(--app-surface-strong)' }}
                      aria-label={muted ? 'Увімкнути звук' : 'Вимкнути звук'}
                    >
                      {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={muted ? 0 : volume}
                      onChange={(e) => {
                        setMuted(false);
                        setVolume(Number(e.target.value));
                      }}
                      className="theme-slider w-24 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </>
          )
        ) : (
          <div className="relative z-10 flex flex-col gap-4 text-white">
            {activeLocal && activeLocal.type === 'video' ? (
              <video
                ref={localVideoRef}
                src={activeLocal.url}
                controls
                onPlay={() => !media.isPlaying && onUpdateMedia({ isPlaying: true, positionSec: localVideoRef.current?.currentTime || 0 })}
                onPause={() => media.isPlaying && onUpdateMedia({ isPlaying: false, positionSec: localVideoRef.current?.currentTime || 0 })}
                className="w-full max-h-[340px] rounded-xl bg-black"
              />
            ) : ytId ? (
              <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
                <iframe
                  title={media.videoTitle}
                  src={`https://www.youtube.com/embed/${ytId}?rel=0`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              </div>
            ) : media.videoUrl ? (
              <video
                ref={localVideoRef}
                src={media.videoUrl}
                controls
                className="w-full max-h-[340px] rounded-xl bg-black"
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center px-4">
                <Film className="h-8 w-8 mb-3 opacity-60" />
                <div className="font-display text-lg font-semibold">Кімната для спільного фільму</div>
                <p className="mt-1 max-w-md text-xs text-white/70 leading-relaxed">
                  Вставте посилання на YouTube / прямий MP4 або оберіть відео зі свого пристрою, щоб синхронізувати старт і паузу.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/80">
              <span>{media.videoTitle || 'Спільний перегляд'} · {formatSec(displaySec)}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleTogglePlay}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 px-3 font-medium cursor-pointer"
                >
                  {media.isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {media.isPlaying ? 'Пауза (таймер)' : 'Синхронний старт'}
                </button>
                <label className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 px-3 font-medium cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  Файл відео
                  <input
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => handleLocalFiles(e, 'video')}
                  />
                </label>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live reactions */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-[var(--app-ink-muted)]">Миттєва реакція на момент:</span>
        <div className="flex items-center gap-1.5">
          {BURST_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              onClick={() => onSendBurst(emoji)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-lg cursor-pointer transition-transform hover:scale-110 active:scale-95"
              style={{
                backgroundColor: 'var(--app-surface-muted)',
                border: '1px solid var(--app-border)',
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>

      {/* Music Playlists (Spotify / Telegram / Local Files) OR Video Form */}
      <div className="mt-5 pt-4 space-y-5" style={{ borderTop: '1px solid var(--app-border)' }}>
        {media.mode === 'music' ? (
          <>
            {/* Add Spotify or Telegram link */}
            <form
              onSubmit={handleAddPlaylist}
              className="rounded-2xl p-4 space-y-3"
              style={{ backgroundColor: 'var(--app-surface-muted)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold">Додати свій плейлист або трек</div>
                <span className="text-[11px] text-[var(--app-ink-muted)]">
                  Spotify · Telegram · пряме MP3
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  value={plUrl}
                  onChange={(e) => setPlUrl(e.target.value)}
                  placeholder="https://open.spotify.com/playlist/... або https://t.me/..."
                  className="sm:col-span-6 min-h-[42px] rounded-xl px-3.5 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--app-surface-strong)',
                    border: '1px solid var(--app-border)',
                    color: 'var(--app-ink)',
                  }}
                />
                <input
                  value={plTitle}
                  onChange={(e) => setPlTitle(e.target.value)}
                  placeholder="Назва (напр. Мій вечір)"
                  className="sm:col-span-3 min-h-[42px] rounded-xl px-3 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--app-surface-strong)',
                    border: '1px solid var(--app-border)',
                    color: 'var(--app-ink)',
                  }}
                />
                <input
                  value={plArtist}
                  onChange={(e) => setPlArtist(e.target.value)}
                  placeholder="Автор / канал"
                  className="sm:col-span-3 min-h-[42px] rounded-xl px-3 text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--app-surface-strong)',
                    border: '1px solid var(--app-border)',
                    color: 'var(--app-ink)',
                  }}
                />
              </div>

              {plError && <div className="text-xs text-rose-500">{plError}</div>}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  className="btn-accent inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Додати у спільний плейлист
                </button>
                <label
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor: 'var(--app-surface-strong)',
                    border: '1px solid var(--app-border)',
                  }}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Додати MP3 з телефону / Telegram
                  <input
                    type="file"
                    accept="audio/*"
                    multiple
                    className="hidden"
                    onChange={(e) => handleLocalFiles(e, 'music')}
                  />
                </label>
              </div>
            </form>

            {/* Shared Spotify / Telegram playlist items */}
            {playlist.length > 0 && (
              <div>
                <div className="mb-2 text-xs font-medium text-[var(--app-ink-muted)]">
                  Спільний плейлист ({playlist.length})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {playlist.map((track) => {
                    const selected = !activeLocal && media.activePlaylistItemId === track.id;
                    const srcLabel =
                      track.source === 'spotify' ? 'Spotify' : track.source === 'telegram' ? 'Telegram' : 'Аудіо';
                    return (
                      <div
                        key={track.id}
                        className="flex items-center justify-between gap-2 rounded-2xl p-3"
                        style={{
                          backgroundColor: selected ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
                          border: selected ? '1px solid var(--app-accent)' : '1px solid transparent',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveLocalId(null);
                            onUpdateMedia({ mode: 'music', activePlaylistItemId: track.id, isPlaying: false, positionSec: 0 });
                          }}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="text-sm font-semibold truncate">{track.title}</div>
                          <div className="text-[11px] text-[var(--app-ink-muted)] truncate">
                            {srcLabel} · {track.artist || 'Плейлист'} · {track.addedBy === me.id ? me.name : friend.name}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePlaylistTrack(track.id)}
                          aria-label="Видалити трек"
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[var(--app-ink-muted)] hover:text-[var(--app-ink)] cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Local files queue from Telegram/phone */}
            {localQueue.filter((q) => q.type === 'music').length > 0 && (
              <div>
                <div className="mb-2 text-xs font-medium text-[var(--app-ink-muted)]">
                  Завантажені файли з цього пристрою
                </div>
                <div className="flex flex-wrap gap-2">
                  {localQueue
                    .filter((q) => q.type === 'music')
                    .map((item) => {
                      const active = activeLocalId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setActiveLocalId(item.id);
                            onUpdateMedia({ mode: 'music', activePlaylistItemId: null, isPlaying: true, positionSec: 0 });
                          }}
                          className="min-h-[38px] rounded-xl px-3 text-xs font-medium truncate max-w-[220px] cursor-pointer"
                          style={{
                            backgroundColor: active ? 'var(--app-accent)' : 'var(--app-surface-muted)',
                            color: active ? 'var(--app-accent-ink)' : 'var(--app-ink)',
                          }}
                        >
                          {item.name}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Built-in offline ambient tracks */}
            <div>
              <div className="mb-2 text-xs font-medium text-[var(--app-ink-muted)]">
                Вбудована фонова атмосфера (працює без інтернету)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {AMBIENT_TRACKS.map((track) => {
                  const selected = !activeLocal && !activePlaylistItem && media.trackId === track.id;
                  return (
                    <button
                      key={track.id}
                      onClick={() => {
                        setActiveLocalId(null);
                        onUpdateMedia({
                          mode: 'music',
                          trackId: track.id,
                          activePlaylistItemId: null,
                          isPlaying: true,
                          positionSec: 0,
                        });
                      }}
                      className="flex flex-col items-start rounded-2xl p-3.5 text-left cursor-pointer transition-colors"
                      style={{
                        backgroundColor: selected ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
                        border: selected ? '1px solid var(--app-accent)' : '1px solid transparent',
                      }}
                    >
                      <div className="flex items-center justify-between w-full gap-2">
                        <span className="font-semibold text-sm truncate">{track.title}</span>
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: track.moodColor }}
                        />
                      </div>
                      <span className="mt-1 text-[11px] text-[var(--app-ink-muted)] line-clamp-1">
                        {track.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <form onSubmit={applyVideoUrl} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              placeholder="Назва фільму..."
              className="sm:col-span-4 min-h-[42px] rounded-xl px-3.5 text-sm outline-none"
              style={{
                backgroundColor: 'var(--app-surface-muted)',
                border: '1px solid var(--app-border)',
                color: 'var(--app-ink)',
              }}
            />
            <input
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              placeholder="Посилання YouTube або прямий .mp4"
              className="sm:col-span-6 min-h-[42px] rounded-xl px-3.5 text-sm outline-none"
              style={{
                backgroundColor: 'var(--app-surface-muted)',
                border: '1px solid var(--app-border)',
                color: 'var(--app-ink)',
              }}
            />
            <button
              type="submit"
              className="sm:col-span-2 btn-accent min-h-[42px] rounded-xl px-4 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Відкрити
            </button>
          </form>
        )}
      </div>
    </section>
  );
};
