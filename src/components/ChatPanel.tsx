import React, { useEffect, useRef, useState } from 'react';
import { Clock, Reply, Send, Wifi, WifiOff, X } from 'lucide-react';
import { NUDGE_OPTIONS } from '../constants';
import type { ChatMessage, MemberId, MemberProfile } from '../types';

interface ChatPanelProps {
  messages: ChatMessage[];
  me: MemberProfile;
  friend: MemberProfile;
  connected: boolean;
  effectiveOnline: boolean;
  offlineModeSimulated: boolean;
  pendingCount: number;
  onToggleOfflineSim: () => void;
  onSend: (text: string, opts?: { replyToId?: string }) => void;
  onReact: (messageId: string, emoji: string) => void;
}

const QUICK_REACTIONS = ['🤍', '🫂', '✨', '😄'];

function formatMsgTime(ts: number): string {
  return new Intl.DateTimeFormat('uk-UA', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ts));
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  me,
  friend,
  connected,
  effectiveOnline,
  offlineModeSimulated,
  pendingCount,
  onToggleOfflineSim,
  onSend,
  onReact,
}) => {
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onSend(draft, { replyToId: replyTo?.id });
    setDraft('');
    setReplyTo(null);
  };

  const getSenderName = (id: MemberId) => (id === me.id ? me.name : friend.name);

  return (
    <section className="surface-panel flex h-[540px] lg:h-[600px] flex-col rounded-3xl overflow-hidden">
      {/* Header */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3.5"
        style={{ borderBottom: '1px solid var(--app-border)' }}
      >
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight">Чат</h2>
          <div className="flex items-center gap-1.5 text-xs text-[var(--app-ink-muted)]">
            <span>{connected && effectiveOnline ? 'Онлайн-синхронізація' : 'Офлайн-черга'}</span>
            {pendingCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span style={{ color: 'var(--app-accent)' }} className="font-medium tabular-nums">
                  {pendingCount} в черзі
                </span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleOfflineSim}
          title="Перевірити роботу чату без інтернету"
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          style={{
            backgroundColor: offlineModeSimulated ? 'var(--app-accent)' : 'var(--app-surface-muted)',
            color: offlineModeSimulated ? 'var(--app-accent-ink)' : 'var(--app-ink)',
          }}
        >
          {effectiveOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
          {offlineModeSimulated ? 'Увімкнути мережу' : 'Офлайн-режим'}
        </button>
      </div>

      {/* Offline notice */}
      {!effectiveOnline && (
        <div
          className="flex items-center gap-2 px-4 sm:px-5 py-2 text-xs"
          style={{
            backgroundColor: 'var(--app-accent-soft)',
            color: 'var(--app-ink)',
            borderBottom: '1px solid var(--app-border)',
          }}
        >
          <Clock className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--app-accent)' }} />
          <span>
            Без інтернету — усі повідомлення зберігаються на пристрої та автоматично надішлються при підключенні.
          </span>
        </div>
      )}

      {/* Messages */}
      <div ref={listRef} className="soft-scroll flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-[var(--app-ink-muted)]">
            Напиши перше повідомлення — чат працює навіть офлайн.
          </div>
        ) : (
          messages.map((msg) => {
            const mine = msg.senderId === me.id;
            const replied = msg.replyToId ? messages.find((m) => m.id === msg.replyToId) : null;
            const nudgeMeta = msg.nudgeKey ? NUDGE_OPTIONS.find((n) => n.key === msg.nudgeKey) : null;
            const reactionsEntries = Object.entries(msg.reactions || {}).filter(([, arr]) => arr.length > 0);

            if (msg.kind === 'nudge') {
              const isCare = msg.id.startsWith('care-msg-');
              const isOffended = msg.text.startsWith('🥺 ');
              const cleanDisplay = isCare
                ? msg.text.replace(/^[^\s]+\s*Турбота:\s*/, '')
                : isOffended
                ? msg.text.replace(/^🥺\s*/, '')
                : msg.text;
              const leadingEmoji = isCare
                ? msg.text.split(' ')[0] || '🤍'
                : isOffended
                ? '🥺'
                : nudgeMeta?.emoji ?? '🫶';

              return (
                <div
                  key={msg.id}
                  className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className="flex items-start gap-2.5 rounded-2xl px-4 py-2.5 text-sm max-w-[88%]"
                    style={{
                      backgroundColor: isOffended
                        ? 'rgba(184, 90, 106, 0.16)'
                        : 'var(--app-accent-soft)',
                      border: isOffended
                        ? '1px solid rgba(184, 90, 106, 0.45)'
                        : isCare
                        ? '1px solid var(--app-accent)'
                        : '1px solid var(--app-border)',
                      color: 'var(--app-ink)',
                    }}
                  >
                    <span className="text-lg leading-none mt-0.5 shrink-0">{leadingEmoji}</span>
                    <div className="min-w-0">
                      {(isCare || isOffended) && (
                        <div
                          className="text-[10px] font-semibold uppercase tracking-wide mb-0.5"
                          style={{ color: isOffended ? '#b85a6a' : 'var(--app-accent)' }}
                        >
                          {isCare ? 'Турбота від друга' : 'Статус образи'}
                        </div>
                      )}
                      <div className="font-medium text-xs leading-snug break-words">{cleanDisplay}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--app-ink-muted)] tabular-nums">
                        <span>{getSenderName(msg.senderId)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatMsgTime(msg.createdAt)}</span>
                        {msg.pending && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span style={{ color: 'var(--app-accent)' }}>В черзі</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                onMouseEnter={() => setHoveredId(msg.id)}
                onMouseLeave={() => setHoveredId(null)}
                className={`group flex flex-col ${mine ? 'items-end' : 'items-start'}`}
              >
                <div className={`flex items-end gap-1.5 max-w-[85%] sm:max-w-[76%] ${mine ? 'flex-row-reverse' : 'flex-row'}`}>
                  <div
                    className="rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words"
                    style={{
                      backgroundColor: mine ? 'var(--app-accent)' : 'var(--app-surface-strong)',
                      color: mine ? 'var(--app-accent-ink)' : 'var(--app-ink)',
                      border: mine ? 'none' : '1px solid var(--app-border)',
                    }}
                  >
                    {replied && (
                      <div
                        className="mb-1.5 rounded-lg px-2 py-1 text-[11px] opacity-80 line-clamp-1"
                        style={{
                          backgroundColor: mine ? 'rgba(255,255,255,0.16)' : 'var(--app-surface-muted)',
                        }}
                      >
                        {getSenderName(replied.senderId)}: {replied.text}
                      </div>
                    )}
                    <div>{msg.text}</div>
                    <div
                      className="mt-1 flex items-center justify-end gap-1.5 text-[10px] tabular-nums opacity-75"
                    >
                      <span>{formatMsgTime(msg.createdAt)}</span>
                      {msg.pending && (
                        <span className="inline-flex items-center gap-0.5 font-medium">
                          <Clock className="h-2.5 w-2.5" />
                          Офлайн
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Quick hover actions */}
                  <div
                    className={`flex items-center gap-0.5 transition-opacity ${
                      hoveredId === msg.id ? 'opacity-100' : 'opacity-0 pointer-events-none sm:group-hover:opacity-100 sm:group-hover:pointer-events-auto'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setReplyTo(msg)}
                      title="Відповісти"
                      className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg text-[var(--app-ink-muted)] hover:text-[var(--app-ink)] cursor-pointer"
                      style={{ backgroundColor: 'var(--app-surface-strong)' }}
                    >
                      <Reply className="h-3 w-3" />
                    </button>
                    {QUICK_REACTIONS.slice(0, 2).map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => onReact(msg.id, emoji)}
                        className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg text-xs cursor-pointer hover:scale-110 transition-transform"
                        style={{ backgroundColor: 'var(--app-surface-strong)' }}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>

                {reactionsEntries.length > 0 && (
                  <div className="mt-1 flex items-center gap-1 px-1">
                    {reactionsEntries.map(([emoji, users]) => (
                      <button
                        key={emoji}
                        onClick={() => onReact(msg.id, emoji)}
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] tabular-nums cursor-pointer"
                        style={{
                          backgroundColor: users.includes(me.id) ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
                          border: '1px solid var(--app-border)',
                          color: 'var(--app-ink)',
                        }}
                      >
                        <span>{emoji}</span>
                        <span>{users.length}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Reply preview */}
      {replyTo && (
        <div
          className="flex items-center justify-between gap-2 px-4 py-2 text-xs"
          style={{ backgroundColor: 'var(--app-surface-muted)', borderTop: '1px solid var(--app-border)' }}
        >
          <span className="truncate text-[var(--app-ink-muted)]">
            Відповідь для <strong className="font-medium text-[var(--app-ink)]">{getSenderName(replyTo.senderId)}</strong>: {replyTo.text}
          </span>
          <button
            type="button"
            onClick={() => setReplyTo(null)}
            className="min-h-[28px] min-w-[28px] flex items-center justify-center rounded-lg cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 p-3 sm:p-3.5"
        style={{ borderTop: '1px solid var(--app-border)', backgroundColor: 'var(--app-surface-strong)' }}
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={1000}
          placeholder={effectiveOnline ? 'Написати повідомлення...' : 'Написати (збережеться в черзі)...'}
          className="min-w-0 flex-1 min-h-[44px] rounded-2xl px-4 text-sm outline-none"
          style={{
            backgroundColor: 'var(--app-surface-muted)',
            color: 'var(--app-ink)',
          }}
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="btn-accent min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl disabled:opacity-40 cursor-pointer shrink-0"
          aria-label="Надіслати"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </section>
  );
};
