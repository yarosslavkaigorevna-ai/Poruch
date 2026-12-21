import React, { useMemo, useState } from 'react';
import { Disc3, ExternalLink, History, Music2, Plus, Send, Trash2, X } from 'lucide-react';
import type { DailySongEntry, MemberProfile } from '../types';

interface DailySongCardProps {
  dailySongs: DailySongEntry[];
  me: MemberProfile;
  friend: MemberProfile;
  onSetSong: (entry: Omit<DailySongEntry, 'id' | 'memberId' | 'createdAt'>) => void;
  onDeleteSong: (id: string) => void;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function detectSongSource(url: string): DailySongEntry['source'] {
  const lower = url.toLowerCase();
  if (lower.includes('t.me/') || lower.includes('telegram.me/')) return 'telegram';
  if (lower.includes('spotify.com')) return 'spotify';
  if (lower.includes('youtu.be/') || lower.includes('youtube.com')) return 'youtube';
  return 'audio';
}

function getEmbedUrl(song: DailySongEntry): string | null {
  if (!song.url) return null;
  try {
    const u = new URL(song.url);
    if (song.source === 'telegram') {
      const m = u.pathname.match(/^\/([a-zA-Z0-9_]+)\/(\d+)$/);
      return m ? `https://t.me/${m[1]}/${m[2]}?embed=1` : null;
    }
    if (song.source === 'spotify') {
      const m = u.pathname.match(/\/(?:intl-[a-z-]+\/)?(track|playlist|album|episode)\/([a-zA-Z0-9]+)/);
      return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator&theme=0` : null;
    }
    if (song.source === 'youtube') {
      if (u.hostname.includes('youtu.be')) {
        const id = u.pathname.slice(1).split('/')[0];
        return id ? `https://www.youtube.com/embed/${id}` : null;
      }
      const v = u.searchParams.get('v');
      return v ? `https://www.youtube.com/embed/${v}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

const SOURCE_META: Record<DailySongEntry['source'], { label: string; color: string }> = {
  telegram: { label: 'Telegram', color: '#2b95d6' },
  spotify: { label: 'Spotify', color: '#1db954' },
  youtube: { label: 'YouTube', color: '#d9534f' },
  audio: { label: 'Аудіо', color: '#8f9ebe' },
};

export const DailySongCard: React.FC<DailySongCardProps> = ({
  dailySongs,
  me,
  friend,
  onSetSong,
  onDeleteSong,
}) => {
  const today = todayIso();
  const [showForm, setShowForm] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const myToday = useMemo(
    () => dailySongs.find((s) => s.memberId === me.id && s.date === today) || null,
    [dailySongs, me.id, today]
  );
  const friendToday = useMemo(
    () => dailySongs.find((s) => s.memberId === friend.id && s.date === today) || null,
    [dailySongs, friend.id, today]
  );

  const [titleDraft, setTitleDraft] = useState(myToday?.title || '');
  const [artistDraft, setArtistDraft] = useState(myToday?.artist || '');
  const [urlDraft, setUrlDraft] = useState(myToday?.url || '');
  const [noteDraft, setNoteDraft] = useState(myToday?.note || '');
  const [err, setErr] = useState<string | null>(null);

  const openEditor = () => {
    setTitleDraft(myToday?.title || '');
    setArtistDraft(myToday?.artist || '');
    setUrlDraft(myToday?.url || '');
    setNoteDraft(myToday?.note || '');
    setErr(null);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = titleDraft.trim();
    if (!cleanTitle) {
      setErr('Напиши назву пісні.');
      return;
    }
    const cleanUrl = urlDraft.trim();
    if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
      setErr('Посилання має починатись з https://');
      return;
    }
    onSetSong({
      date: today,
      title: cleanTitle,
      artist: artistDraft.trim(),
      url: cleanUrl,
      source: cleanUrl ? detectSongSource(cleanUrl) : 'telegram',
      note: noteDraft.trim(),
    });
    setShowForm(false);
    setErr(null);
  };

  const renderSongTile = (person: MemberProfile, song: DailySongEntry | null, isSelf: boolean) => {
    const meta = song ? SOURCE_META[song.source] : null;
    const embedUrl = song ? getEmbedUrl(song) : null;
    const isExpanded = Boolean(song && expandedId === song.id);

    return (
      <div
        className="rounded-2xl p-4 flex flex-col justify-between gap-3"
        style={{ backgroundColor: 'var(--app-surface-muted)' }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: song ? 'var(--app-accent-soft)' : 'var(--app-surface-strong)' }}
            >
              <Disc3 className={`h-5 w-5 ${song ? 'animate-spin' : ''}`} style={{ color: 'var(--app-accent)', animationDuration: '9s' }} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-[var(--app-ink-muted)] truncate">
                {isSelf ? `Твоя пісня дня` : `Пісня дня · ${person.name}`}
              </div>
              {song ? (
                <div className="font-display text-sm font-bold truncate">{song.title}</div>
              ) : (
                <div className="text-xs font-medium text-[var(--app-ink-muted)]">
                  Ще не обрано сьогодні
                </div>
              )}
              {song?.artist && (
                <div className="text-[11px] text-[var(--app-ink-muted)] truncate">{song.artist}</div>
              )}
            </div>
          </div>
          {song && meta && (
            <span
              className="rounded-lg px-2 py-0.5 text-[10px] font-semibold text-white shrink-0"
              style={{ backgroundColor: meta.color }}
            >
              {meta.label}
            </span>
          )}
        </div>

        {song?.note && (
          <div
            className="rounded-xl px-3 py-2 text-xs leading-relaxed"
            style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-border)' }}
          >
            «{song.note}»
          </div>
        )}

        {song && isExpanded && (
          <div className="space-y-2">
            {embedUrl ? (
              <div className="overflow-hidden rounded-xl" style={{ border: '1px solid var(--app-border)' }}>
                <iframe
                  src={embedUrl}
                  title={song.title}
                  className={`w-full border-0 ${song.source === 'telegram' ? 'h-[260px]' : song.source === 'youtube' ? 'h-[210px]' : 'h-[152px]'}`}
                  allow="autoplay; clipboard-write; encrypted-media; picture-in-picture"
                  loading="lazy"
                />
              </div>
            ) : song.url && song.source === 'audio' ? (
              <audio src={song.url} controls className="w-full" />
            ) : null}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
            {song && (embedUrl || (song.url && song.source === 'audio')) && (
              <button
                type="button"
                onClick={() => setExpandedId(isExpanded ? null : song.id)}
                className="btn-accent inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 text-[11px] font-semibold cursor-pointer"
              >
                <Music2 className="h-3.5 w-3.5" />
                {isExpanded ? 'Сховати плеєр' : 'Слухати тут'}
              </button>
            )}
            {song?.url && (
              <a
                href={song.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 text-[11px] font-medium"
                style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-border)', color: 'var(--app-ink)' }}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {song.source === 'telegram' ? 'В Telegram' : 'Відкрити'}
              </a>
            )}
          </div>

          {isSelf && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={openEditor}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl px-3 text-[11px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-border)' }}
              >
                <Plus className="h-3.5 w-3.5" />
                {song ? 'Змінити' : 'Додати'}
              </button>
              {song && (
                <button
                  type="button"
                  onClick={() => onDeleteSong(song.id)}
                  aria-label="Видалити пісню дня"
                  className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-xl text-[var(--app-ink-muted)] hover:text-[var(--app-ink)] cursor-pointer"
                  style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-border)' }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const pastSongs = dailySongs.filter((s) => s.date !== today).slice(0, 8);

  return (
    <section className="surface-panel rounded-3xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base sm:text-lg font-bold tracking-tight">
            Пісня, що описує день
          </h3>
          <p className="text-[11px] text-[var(--app-ink-muted)]">
            Кожен додає свою пісню з Telegram, Spotify або YouTube · {today}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <a
            href="https://t.me/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 text-[11px] font-medium"
            style={{ backgroundColor: 'rgba(43, 149, 214, 0.14)', color: '#2b95d6', border: '1px solid rgba(43, 149, 214, 0.32)' }}
          >
            <Send className="h-3 w-3" />
            Telegram
          </a>
          {pastSongs.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl px-2.5 text-[11px] font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--app-surface-muted)', border: '1px solid var(--app-border)' }}
            >
              <History className="h-3.5 w-3.5" />
              Історія
            </button>
          )}
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl p-4 space-y-2.5"
          style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-accent)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Моя пісня дня</span>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1 text-[var(--app-ink-muted)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              maxLength={120}
              placeholder="Назва пісні *"
              className="min-h-[40px] rounded-xl px-3 text-xs outline-none"
              style={{ backgroundColor: 'var(--app-surface-muted)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
            />
            <input
              value={artistDraft}
              onChange={(e) => setArtistDraft(e.target.value)}
              maxLength={80}
              placeholder="Виконавець (необовʼязково)"
              className="min-h-[40px] rounded-xl px-3 text-xs outline-none"
              style={{ backgroundColor: 'var(--app-surface-muted)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
            />
          </div>
          <input
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="Встав посилання з Telegram (https://t.me/...), Spotify або YouTube"
            className="w-full min-h-[40px] rounded-xl px-3 text-xs outline-none"
            style={{ backgroundColor: 'var(--app-surface-muted)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
          />
          <input
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            maxLength={180}
            placeholder="Чому саме ця пісня сьогодні? (необовʼязково)"
            className="w-full min-h-[40px] rounded-xl px-3 text-xs outline-none"
            style={{ backgroundColor: 'var(--app-surface-muted)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
          />
          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--app-ink-muted)]">
            <span>Порада: у Telegram натисни на пісню → «Копіювати посилання»</span>
            <button
              type="submit"
              className="btn-accent min-h-[36px] rounded-xl px-4 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Зберегти
            </button>
          </div>
          {err && <div className="text-xs text-rose-400">{err}</div>}
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {renderSongTile(me, myToday, true)}
        {renderSongTile(friend, friendToday, false)}
      </div>

      {showHistory && pastSongs.length > 0 && (
        <div className="pt-3 space-y-2" style={{ borderTop: '1px solid var(--app-border)' }}>
          <div className="text-[11px] font-medium text-[var(--app-ink-muted)]">Попередні дні</div>
          <div className="space-y-1.5">
            {pastSongs.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
                style={{ backgroundColor: 'var(--app-surface-muted)' }}
              >
                <div className="min-w-0 truncate">
                  <span className="font-mono-num text-[10px] text-[var(--app-ink-muted)] mr-2">{s.date}</span>
                  <span className="font-semibold">{s.memberId === me.id ? me.name : friend.name}:</span>{' '}
                  <span>{s.title}{s.artist ? ` — ${s.artist}` : ''}</span>
                </div>
                {s.url && (
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-medium shrink-0"
                    style={{ color: 'var(--app-accent)' }}
                  >
                    Слухати
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
