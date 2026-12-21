import React, { useMemo, useState } from 'react';
import { Heart, Send } from 'lucide-react';
import {
  CARE_SUGGESTIONS,
  formatRelativeTime,
  getCurrentSeason,
  SEASON_LABELS,
} from '../constants';
import type { CareNote, CareSeason, MemberProfile } from '../types';

interface CareNudgesCardProps {
  careNotes: CareNote[];
  me: MemberProfile;
  friend: MemberProfile;
  onSendCare: (text: string, emoji: string, season?: CareSeason) => void;
  onOpenChat?: () => void;
}

const CUSTOM_EMOJIS = ['🧣', '🧢', '☕', '🍽️', '📚', '🌙', '💧', '🤍'];

export const CareNudgesCard: React.FC<CareNudgesCardProps> = ({
  careNotes,
  me,
  friend,
  onSendCare,
  onOpenChat,
}) => {
  const currentSeason = useMemo(() => getCurrentSeason(), []);
  const [filterSeason, setFilterSeason] = useState<'season' | 'any'>('season');
  const [customText, setCustomText] = useState('');
  const [customEmoji, setCustomEmoji] = useState('🧣');
  const [sentFlash, setSentFlash] = useState<string | null>(null);

  const visibleSuggestions = useMemo(() => {
    if (filterSeason === 'season') {
      return CARE_SUGGESTIONS.filter((s) => s.season === currentSeason);
    }
    return CARE_SUGGESTIONS.filter((s) => s.season === 'any');
  }, [filterSeason, currentSeason]);

  const incomingCare = useMemo(
    () => careNotes.find((c) => c.fromId === friend.id) || null,
    [careNotes, friend.id]
  );

  const triggerSend = (text: string, emoji: string, season?: CareSeason) => {
    onSendCare(text, emoji, season);
    setSentFlash(`${emoji} Надіслано ${friend.name} у чат і сповіщення`);
    window.setTimeout(() => setSentFlash(null), 2800);
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customText.trim()) return;
    triggerSend(customText.trim(), customEmoji, currentSeason);
    setCustomText('');
  };

  const seasonMeta = SEASON_LABELS[currentSeason];

  return (
    <section className="surface-panel rounded-3xl p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Heart className="h-4 w-4 shrink-0" style={{ color: 'var(--app-accent)' }} />
          <div>
            <h3 className="font-display text-base font-bold tracking-tight">
              Турбота для {friend.name}
            </h3>
            <p className="text-[11px] text-[var(--app-ink-muted)]">
              Поради за порою року ({seasonMeta.emoji} {seasonMeta.label}) або своє повідомлення
            </p>
          </div>
        </div>
        {sentFlash && (
          <div className="flex items-center gap-2">
            <span
              className="rounded-xl px-2.5 py-1 text-[11px] font-semibold"
              style={{ backgroundColor: 'var(--app-accent-soft)', color: 'var(--app-accent)' }}
            >
              {sentFlash}
            </span>
            {onOpenChat && (
              <button
                type="button"
                onClick={onOpenChat}
                className="text-[11px] font-semibold underline cursor-pointer whitespace-nowrap"
                style={{ color: 'var(--app-accent)' }}
              >
                У чат →
              </button>
            )}
          </div>
        )}
      </div>

      {/* Latest care note received from friend */}
      {incomingCare && (
        <div
          className="rounded-2xl px-3.5 py-2.5 flex items-start gap-2.5 text-xs"
          style={{
            backgroundColor: 'var(--app-accent-soft)',
            border: '1px solid var(--app-accent)',
          }}
        >
          <span className="text-lg leading-none mt-0.5">{incomingCare.emoji}</span>
          <div className="min-w-0 flex-1">
            <div className="font-semibold">
              {friend.name} піклується про тебе:
            </div>
            <div className="mt-0.5 leading-relaxed">{incomingCare.text}</div>
            <div className="mt-0.5 text-[10px] text-[var(--app-ink-muted)]">
              {formatRelativeTime(incomingCare.createdAt)}
            </div>
          </div>
        </div>
      )}

      {/* Filter: Seasonal vs Everyday */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setFilterSeason('season')}
          className="min-h-[34px] rounded-xl px-3 text-xs font-medium cursor-pointer"
          style={{
            backgroundColor: filterSeason === 'season' ? 'var(--app-accent)' : 'var(--app-surface-muted)',
            color: filterSeason === 'season' ? 'var(--app-accent-ink)' : 'var(--app-ink)',
          }}
        >
          {seasonMeta.emoji} {seasonMeta.label}
        </button>
        <button
          type="button"
          onClick={() => setFilterSeason('any')}
          className="min-h-[34px] rounded-xl px-3 text-xs font-medium cursor-pointer"
          style={{
            backgroundColor: filterSeason === 'any' ? 'var(--app-accent)' : 'var(--app-surface-muted)',
            color: filterSeason === 'any' ? 'var(--app-accent-ink)' : 'var(--app-ink)',
          }}
        >
          Щодня
        </button>
      </div>

      {/* Quick preset care suggestions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {visibleSuggestions.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => triggerSend(item.text, item.emoji, item.season)}
            className="flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-xs cursor-pointer transition-transform active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--app-surface-muted)',
              border: '1px solid var(--app-border)',
              color: 'var(--app-ink)',
            }}
          >
            <span className="text-base leading-none shrink-0">{item.emoji}</span>
            <span className="leading-snug">{item.text}</span>
          </button>
        ))}
      </div>

      {/* Custom care advice */}
      <form onSubmit={handleCustomSubmit} className="space-y-2 pt-2" style={{ borderTop: '1px solid var(--app-border)' }}>
        <div className="flex flex-wrap items-center gap-1">
          {CUSTOM_EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => setCustomEmoji(em)}
              className="h-8 w-8 rounded-lg text-sm flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: customEmoji === em ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
                border: customEmoji === em ? '1.5px solid var(--app-accent)' : '1px solid transparent',
              }}
            >
              {em}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            maxLength={180}
            placeholder={`Напиши свою пораду або нагадування для ${friend.name}...`}
            className="min-w-0 flex-1 min-h-[40px] rounded-xl px-3 text-xs outline-none"
            style={{
              backgroundColor: 'var(--app-surface-muted)',
              border: '1px solid var(--app-border)',
              color: 'var(--app-ink)',
            }}
          />
          <button
            type="submit"
            className="btn-accent inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Send className="h-3.5 w-3.5" />
            Надіслати
          </button>
        </div>
      </form>
      <div className="sr-only">{me.name}</div>
    </section>
  );
};
