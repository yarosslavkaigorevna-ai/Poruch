import React, { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { formatRelativeTime, MOOD_OPTIONS } from '../constants';
import type { MemberProfile, MoodEntry, MoodKey } from '../types';

interface MoodJarPanelProps {
  moods: MoodEntry[];
  me: MemberProfile;
  friend: MemberProfile;
  isDark: boolean;
  onAddMood: (mood: MoodKey, note: string) => void;
  onDeleteMood: (id: string) => void;
}

export const MoodJarPanel: React.FC<MoodJarPanelProps> = ({
  moods,
  me,
  friend,
  isDark,
  onAddMood,
  onDeleteMood,
}) => {
  const [filter, setFilter] = useState<'all' | 'me' | 'friend'>('all');
  const [selectedMood, setSelectedMood] = useState<MoodKey>('calm');
  const [note, setNote] = useState('');
  const [activePebble, setActivePebble] = useState<MoodEntry | null>(null);

  const filtered = useMemo(() => {
    const list =
      filter === 'me'
        ? moods.filter((m) => m.memberId === me.id)
        : filter === 'friend'
        ? moods.filter((m) => m.memberId === friend.id)
        : moods;
    return [...list].sort((a, b) => a.createdAt - b.createdAt);
  }, [moods, filter, me.id, friend.id]);

  // Compute deterministic stacked pebble coordinates inside the jar
  const pebbles = useMemo(() => {
    const shown = filtered.slice(-28);
    return shown.map((entry, idx) => {
      const col = idx % 5;
      const row = Math.floor(idx / 5);
      const jitter = ((idx * 17) % 9) - 4;
      const x = 66 + col * 37 + (row % 2 === 1 ? 14 : 0) + jitter;
      const y = 266 - row * 28 - ((idx * 11) % 6);
      const rx = 20 + ((idx * 7) % 4);
      const ry = 14 + ((idx * 5) % 3);
      const rot = ((idx * 23) % 24) - 12;
      const meta = MOOD_OPTIONS.find((m) => m.key === entry.mood) || MOOD_OPTIONS[0];
      return {
        entry,
        x: Math.min(220, Math.max(58, x)),
        y: Math.max(82, y),
        rx,
        ry,
        rot,
        color: isDark ? meta.darkColor : meta.color,
        meta,
      };
    });
  }, [filtered, isDark]);

  const distribution = useMemo(() => {
    const counts = new Map<MoodKey, number>();
    filtered.forEach((m) => counts.set(m.mood, (counts.get(m.mood) || 0) + 1));
    return MOOD_OPTIONS.map((opt) => ({
      opt,
      count: counts.get(opt.key) || 0,
      pct: filtered.length > 0 ? Math.round(((counts.get(opt.key) || 0) / filtered.length) * 100) : 0,
    })).filter((d) => d.count > 0);
  }, [filtered]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAddMood(selectedMood, note);
    setNote('');
  };

  return (
    <section className="surface-panel rounded-3xl p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">Банка настрою</h2>
          <div className="mt-0.5 text-xs text-[var(--app-ink-muted)] tabular-nums">
            {filtered.length} спогадів у склі · натисни на камінчик, щоб прочитати нотатку
          </div>
        </div>

        <div
          className="inline-flex items-center gap-1 rounded-xl p-1"
          style={{ backgroundColor: 'var(--app-surface-muted)' }}
        >
          {[
            { id: 'all', label: 'Спільна' },
            { id: 'me', label: 'Моя' },
            { id: 'friend', label: friend.name },
          ].map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id as 'all' | 'me' | 'friend')}
                className="min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--app-surface-strong)' : 'transparent',
                  color: active ? 'var(--app-ink)' : 'var(--app-ink-muted)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Glass Jar Visualization */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div
            className="relative w-full max-w-[300px] rounded-3xl p-4 flex flex-col items-center"
            style={{ backgroundColor: 'var(--app-surface-muted)' }}
          >
            <svg viewBox="0 0 280 310" className="w-full h-auto" role="img" aria-label="Банка настрою">
              {/* Cork / wooden lid */}
              <rect
                x="84"
                y="18"
                width="112"
                height="24"
                rx="8"
                fill={isDark ? '#6f655c' : '#b7a594'}
                opacity="0.92"
              />
              <rect
                x="96"
                y="40"
                width="88"
                height="16"
                rx="4"
                fill="none"
                stroke={isDark ? 'rgba(255,255,255,0.22)' : 'rgba(30,38,36,0.18)'}
                strokeWidth="2"
              />
              {/* Jar body */}
              <path
                d="M96 56 L184 56 C214 64 242 82 242 120 L242 252 C242 280 220 294 188 294 L92 294 C60 294 38 280 38 252 L38 120 C38 82 66 64 96 56 Z"
                fill={isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.45)'}
                stroke={isDark ? 'rgba(255,255,255,0.20)' : 'rgba(30,38,36,0.16)'}
                strokeWidth="2.5"
              />
              {/* Frosted glass mood pebbles */}
              {pebbles.map(({ entry, x, y, rx, ry, rot, color }) => {
                const isSelected = activePebble?.id === entry.id;
                return (
                  <g
                    key={entry.id}
                    transform={`translate(${x}, ${y}) rotate(${rot})`}
                    onClick={() => setActivePebble(entry)}
                    className="cursor-pointer transition-transform"
                  >
                    <ellipse
                      cx="0"
                      cy="0"
                      rx={rx}
                      ry={ry}
                      fill={color}
                      fillOpacity={isSelected ? 0.98 : 0.84}
                      stroke={isSelected ? (isDark ? '#ffffff' : '#1e2624') : 'rgba(255,255,255,0.35)'}
                      strokeWidth={isSelected ? 2 : 1}
                    />
                    <ellipse
                      cx={-rx * 0.28}
                      cy={-ry * 0.32}
                      rx={rx * 0.35}
                      ry={ry * 0.22}
                      fill="#ffffff"
                      fillOpacity="0.28"
                    />
                  </g>
                );
              })}
              {/* Glass highlight */}
              <path
                d="M58 120 C58 96 72 80 90 74"
                fill="none"
                stroke="#ffffff"
                strokeOpacity={isDark ? '0.16' : '0.55'}
                strokeWidth="4"
                strokeLinecap="round"
              />
            </svg>

            {activePebble ? (
              <div
                className="mt-2 w-full rounded-2xl p-3 text-xs"
                style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-border)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">
                    {MOOD_OPTIONS.find((m) => m.key === activePebble.mood)?.emoji}{' '}
                    {MOOD_OPTIONS.find((m) => m.key === activePebble.mood)?.label}
                  </span>
                  <span className="text-[11px] text-[var(--app-ink-muted)]">
                    {activePebble.memberId === me.id ? me.name : friend.name} · {formatRelativeTime(activePebble.createdAt)}
                  </span>
                </div>
                {activePebble.note && (
                  <p className="mt-1 text-[var(--app-ink-muted)] leading-relaxed">{activePebble.note}</p>
                )}
              </div>
            ) : (
              <div className="mt-2 text-[11px] text-[var(--app-ink-muted)]">
                Обери камінчик, щоб побачити деталі
              </div>
            )}
          </div>

          {/* Subtle mood distribution bar */}
          {distribution.length > 0 && (
            <div className="mt-4 w-full max-w-[300px]">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--app-surface-muted)' }}>
                {distribution.map(({ opt, count }) => (
                  <div
                    key={opt.key}
                    style={{
                      width: `${(count / filtered.length) * 100}%`,
                      backgroundColor: isDark ? opt.darkColor : opt.color,
                    }}
                    title={`${opt.label}: ${count}`}
                  />
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--app-ink-muted)] tabular-nums">
                {distribution.slice(0, 4).map(({ opt, pct }) => (
                  <span key={opt.key} className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: isDark ? opt.darkColor : opt.color }} />
                    {opt.label} {pct}%
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Add new mood + history list */}
        <div className="lg:col-span-7 space-y-5">
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl p-4"
            style={{ backgroundColor: 'var(--app-surface-muted)' }}
          >
            <div className="text-xs font-medium text-[var(--app-ink-muted)] mb-2.5">
              Покласти настрій у банку
            </div>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {MOOD_OPTIONS.map((opt) => {
                const active = selectedMood === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setSelectedMood(opt.key)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? (isDark ? opt.darkColor : opt.color) : 'var(--app-surface-strong)',
                      color: active ? (isDark ? '#101513' : '#18201d') : 'var(--app-ink)',
                      border: '1px solid var(--app-border)',
                    }}
                  >
                    <span>{opt.emoji}</span>
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={140}
                placeholder="Що вплинуло на твій стан? (необовʼязково)"
                className="min-w-0 flex-1 min-h-[42px] rounded-xl px-3.5 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--app-surface-strong)',
                  border: '1px solid var(--app-border)',
                  color: 'var(--app-ink)',
                }}
              />
              <button
                type="submit"
                className="btn-accent min-h-[42px] rounded-xl px-5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Додати
              </button>
            </div>
          </form>

          <div>
            <div className="mb-2 text-xs font-medium text-[var(--app-ink-muted)]">Останні записи</div>
            <div className="soft-scroll max-h-[260px] overflow-y-auto divide-y" style={{ borderColor: 'var(--app-border)' }}>
              {[...filtered].reverse().slice(0, 12).map((entry) => {
                const meta = MOOD_OPTIONS.find((m) => m.key === entry.mood) || MOOD_OPTIONS[0];
                return (
                  <div
                    key={entry.id}
                    className="flex items-start justify-between gap-3 py-2.5"
                    style={{ borderColor: 'var(--app-border)' }}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className="mt-1 h-3 w-3 rounded-full shrink-0"
                        style={{ backgroundColor: isDark ? meta.darkColor : meta.color }}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="font-semibold">{meta.label}</span>
                          <span aria-hidden="true" className="text-[var(--app-ink-muted)]">·</span>
                          <span className="text-[var(--app-ink-muted)]">
                            {entry.memberId === me.id ? me.name : friend.name}
                          </span>
                          <span aria-hidden="true" className="text-[var(--app-ink-muted)]">·</span>
                          <span className="text-[var(--app-ink-muted)]">{formatRelativeTime(entry.createdAt)}</span>
                        </div>
                        {entry.note && (
                          <p className="mt-0.5 text-xs text-[var(--app-ink-muted)] leading-relaxed break-words">
                            {entry.note}
                          </p>
                        )}
                      </div>
                    </div>
                    {entry.memberId === me.id && (
                      <button
                        type="button"
                        onClick={() => onDeleteMood(entry.id)}
                        aria-label="Видалити запис"
                        className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[var(--app-ink-muted)] hover:text-[var(--app-ink)] cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
