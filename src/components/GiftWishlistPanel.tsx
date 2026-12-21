import React, { useState } from 'react';
import { Cake, Check, ExternalLink, Gift, Plus, Trash2 } from 'lucide-react';
import {
  formatBirthdayShort,
  getDaysUntilBirthday,
  pluralizeDaysUa,
} from '../lib/birthday';
import type { MemberProfile, WishlistItem } from '../types';

interface GiftWishlistPanelProps {
  me: MemberProfile;
  friend: MemberProfile;
  wishlist: WishlistItem[];
  onAdd: (title: string, note: string, link: string) => void;
  onToggleReserve: (id: string) => void;
  onDelete: (id: string) => void;
  initialView?: 'mine' | 'friend';
}

export const GiftWishlistPanel: React.FC<GiftWishlistPanelProps> = ({
  me,
  friend,
  wishlist,
  onAdd,
  onToggleReserve,
  onDelete,
  initialView = 'mine',
}) => {
  const [view, setView] = useState<'mine' | 'friend'>(initialView);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [link, setLink] = useState('');

  const myItems = wishlist.filter((w) => w.ownerId === me.id);
  const friendItems = wishlist.filter((w) => w.ownerId === friend.id);

  const myDays = getDaysUntilBirthday(me.birthday);
  const friendDays = getDaysUntilBirthday(friend.birthday);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd(title, note, link);
    setTitle('');
    setNote('');
    setLink('');
  };

  const renderCountdown = (person: MemberProfile, days: number | null) => {
    if (days === null) return 'Дата народження ще не вказана';
    const dateLabel = formatBirthdayShort(person.birthday);
    if (days === 0) return `${dateLabel} · Сьогодні день народження!`;
    return `${dateLabel} · через ${pluralizeDaysUa(days)}`;
  };

  return (
    <section className="surface-panel rounded-3xl p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight flex items-center gap-2">
            <Gift className="h-5 w-5" style={{ color: 'var(--app-accent)' }} />
            Чек-лист подарунків
          </h2>
          <p className="mt-0.5 text-xs text-[var(--app-ink-muted)]">
            За місяць до дня народження тут зручно зібрати побажання — друг обере сюрприз без спойлерів
          </p>
        </div>

        <div
          className="inline-grid grid-cols-2 gap-1 rounded-2xl p-1"
          style={{ backgroundColor: 'var(--app-surface-muted)' }}
        >
          <button
            type="button"
            onClick={() => setView('mine')}
            className="min-h-[36px] rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
            style={
              view === 'mine'
                ? { backgroundColor: 'var(--app-surface-strong)', color: 'var(--app-ink)' }
                : { color: 'var(--app-ink-muted)' }
            }
          >
            Мій список ({myItems.length})
          </button>
          <button
            type="button"
            onClick={() => setView('friend')}
            className="min-h-[36px] rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
            style={
              view === 'friend'
                ? { backgroundColor: 'var(--app-surface-strong)', color: 'var(--app-ink)' }
                : { color: 'var(--app-ink-muted)' }
            }
          >
            {friend.name} ({friendItems.length})
          </button>
        </div>
      </div>

      {/* Birthday countdown banner inside wishlist */}
      <div
        className="mb-4 flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs"
        style={{
          backgroundColor:
            (view === 'mine' ? myDays : friendDays) !== null &&
            (view === 'mine' ? myDays! : friendDays!) <= 31
              ? 'var(--app-accent-soft)'
              : 'var(--app-surface-muted)',
        }}
      >
        <Cake className="h-4 w-4 shrink-0" style={{ color: 'var(--app-accent)' }} />
        <span className="font-medium">
          {view === 'mine' ? renderCountdown(me, myDays) : renderCountdown(friend, friendDays)}
        </span>
      </div>

      {view === 'mine' ? (
        <>
          <form onSubmit={handleSubmit} className="mb-4 space-y-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                placeholder="Що хотів(-ла) б отримати в подарунок?"
                className="min-w-0 flex-1 min-h-[42px] rounded-xl px-3.5 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--app-surface-muted)',
                  border: '1px solid var(--app-border)',
                  color: 'var(--app-ink)',
                }}
              />
              <button
                type="submit"
                className="btn-accent inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Додати
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={200}
                placeholder="Колір, розмір, побажання (необовʼязково)"
                className="min-h-[38px] rounded-xl px-3 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--app-surface-muted)',
                  border: '1px solid var(--app-border)',
                  color: 'var(--app-ink)',
                }}
              />
              <input
                value={link}
                onChange={(e) => setLink(e.target.value)}
                maxLength={400}
                placeholder="Посилання https://... (необовʼязково)"
                className="min-h-[38px] rounded-xl px-3 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--app-surface-muted)',
                  border: '1px solid var(--app-border)',
                  color: 'var(--app-ink)',
                }}
              />
            </div>
          </form>

          {myItems.length === 0 ? (
            <div className="py-7 text-center text-xs text-[var(--app-ink-muted)]">
              Поки що порожньо. Додай кілька ідей, щоб {friend.name} міг(ла) обрати подарунок.
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
              {myItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 py-3"
                  style={{ borderColor: 'var(--app-border)' }}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium">{item.title}</div>
                    {item.note && (
                      <div className="mt-0.5 text-xs text-[var(--app-ink-muted)]">{item.note}</div>
                    )}
                    {item.link && (
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium hover:underline"
                        style={{ color: 'var(--app-accent)' }}
                      >
                        Переглянути посилання
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label="Видалити подарунок"
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[var(--app-ink-muted)] hover:text-[var(--app-ink)] cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <p className="pt-3 text-[11px] text-[var(--app-ink-muted)]">
                {friend.name} бачить цей список і може таємно позначити, що саме подарує, щоб не зіпсувати сюрприз.
              </p>
            </div>
          )}
        </>
      ) : (
        <>
          {friendItems.length === 0 ? (
            <div className="py-7 text-center text-xs text-[var(--app-ink-muted)]">
              {friend.name} ще не заповнив(-ла) свій чек-лист подарунків.
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
              {friendItems.map((item) => {
                const pickedByMe = item.reservedBy === me.id;
                return (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 py-3"
                    style={{ borderColor: 'var(--app-border)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium">{item.title}</div>
                      {item.note && (
                        <div className="mt-0.5 text-xs text-[var(--app-ink-muted)]">{item.note}</div>
                      )}
                      {item.link && (
                        <a
                          href={item.link}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium hover:underline"
                          style={{ color: 'var(--app-accent)' }}
                        >
                          Відкрити посилання
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleReserve(item.id)}
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                      style={
                        pickedByMe
                          ? {
                              backgroundColor: 'var(--app-accent)',
                              color: 'var(--app-accent-ink)',
                            }
                          : {
                              backgroundColor: 'var(--app-surface-muted)',
                              color: 'var(--app-ink)',
                              border: '1px solid var(--app-border)',
                            }
                      }
                    >
                      {pickedByMe && <Check className="h-3.5 w-3.5" />}
                      {pickedByMe ? 'Я подарую' : 'Обрати'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
};
