import React, { useEffect, useMemo, useState } from 'react';
import { Check, Lock, Plus, Trash2 } from 'lucide-react';
import type { MemberId } from '../types';

interface PrivatePlanItem {
  id: string;
  text: string;
  note?: string;
  done: boolean;
  createdAt: number;
}

interface PrivatePlansPanelProps {
  roomId: string;
  memberId: MemberId;
}

function storageKey(roomId: string, memberId: MemberId): string {
  return `poruch_private_plans_${roomId}_${memberId}`;
}

const PRIVATE_PLANS_ENABLED_KEY = 'poruch_private_plans_enabled_v1';

export const PrivatePlansPanel: React.FC<PrivatePlansPanelProps> = ({ roomId, memberId }) => {
  const key = storageKey(roomId, memberId);
  const [enabled, setEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PRIVATE_PLANS_ENABLED_KEY) === '1';
    } catch {
      return false;
    }
  });

  const toggleEnabled = () => {
    setEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PRIVATE_PLANS_ENABLED_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };
  const [items, setItems] = useState<PrivatePlanItem[]>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as PrivatePlanItem[]) : [];
    } catch {
      return [];
    }
  });
  const [filter, setFilter] = useState<'all' | 'active' | 'done'>('all');
  const [textDraft, setTextDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      setItems(raw ? (JSON.parse(raw) as PrivatePlanItem[]) : []);
    } catch {
      setItems([]);
    }
  }, [key]);

  const persist = (next: PrivatePlanItem[]) => {
    setItems(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // ignore quota
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = textDraft.trim();
    if (!clean) return;
    const item: PrivatePlanItem = {
      id: `priv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      text: clean,
      note: noteDraft.trim() || undefined,
      done: false,
      createdAt: Date.now(),
    };
    persist([item, ...items]);
    setTextDraft('');
    setNoteDraft('');
  };

  const handleToggle = (id: string) => {
    persist(items.map((it) => (it.id === id ? { ...it, done: !it.done } : it)));
  };

  const handleDelete = (id: string) => {
    persist(items.filter((it) => it.id !== id));
  };

  const filtered = useMemo(() => {
    if (filter === 'active') return items.filter((i) => !i.done);
    if (filter === 'done') return items.filter((i) => i.done);
    return items;
  }, [items, filter]);

  const activeCount = items.filter((i) => !i.done).length;

  if (!enabled) {
    return (
      <div className="surface-panel rounded-3xl p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--app-accent-soft)', color: 'var(--app-accent)' }}
          >
            <Lock className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold">Мої плани й нотатки</div>
            <div className="text-[11px] text-[var(--app-ink-muted)] truncate">
              За бажанням: особисті записи лише для тебе (друг не бачить)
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
    <section className="surface-panel rounded-3xl p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 shrink-0" style={{ color: 'var(--app-accent)' }} />
            <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight">
              Мої плани й нотатки
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[var(--app-ink-muted)]">
            Особисте — зберігається тільки на твоєму пристрої, друг цього не бачить
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono-num text-[var(--app-ink-muted)]">
            Активних: {activeCount}
          </span>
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

      <form onSubmit={handleAdd} className="space-y-2">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={textDraft}
            onChange={(e) => setTextDraft(e.target.value)}
            maxLength={140}
            placeholder="Що тобі потрібно зробити або записати?"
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
        <input
          value={noteDraft}
          onChange={(e) => setNoteDraft(e.target.value)}
          maxLength={240}
          placeholder="Деталі або нотатка (необовʼязково)"
          className="w-full min-h-[38px] rounded-xl px-3.5 text-xs outline-none"
          style={{
            backgroundColor: 'var(--app-surface-muted)',
            border: '1px solid var(--app-border)',
            color: 'var(--app-ink)',
          }}
        />
      </form>

      <div className="flex items-center gap-1.5">
        {(
          [
            { key: 'all', label: `Усі (${items.length})` },
            { key: 'active', label: `В планах (${activeCount})` },
            { key: 'done', label: `Готово (${items.length - activeCount})` },
          ] as const
        ).map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className="min-h-[34px] rounded-xl px-3 text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: filter === f.key ? 'var(--app-accent)' : 'var(--app-surface-muted)',
              color: filter === f.key ? 'var(--app-accent-ink)' : 'var(--app-ink)',
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div
          className="rounded-2xl p-6 text-center text-xs text-[var(--app-ink-muted)]"
          style={{ backgroundColor: 'var(--app-surface-muted)' }}
        >
          Поки що немає особистих нотаток. Запиши сюди все, що важливо тільки для тебе.
        </div>
      ) : (
        <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-3 py-3"
              style={{ borderColor: 'var(--app-border)' }}
            >
              <button
                type="button"
                onClick={() => handleToggle(item.id)}
                className="flex items-start gap-3 min-w-0 flex-1 text-left cursor-pointer"
              >
                <span
                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md transition-colors"
                  style={{
                    backgroundColor: item.done ? 'var(--app-accent)' : 'var(--app-surface-muted)',
                    border: '1px solid var(--app-border-strong)',
                    color: item.done ? 'var(--app-accent-ink)' : 'transparent',
                  }}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <div className={`text-sm leading-snug ${item.done ? 'line-through opacity-55' : ''}`}>
                    {item.text}
                  </div>
                  {item.note && (
                    <div className="mt-0.5 text-xs text-[var(--app-ink-muted)] leading-relaxed">
                      {item.note}
                    </div>
                  )}
                </div>
              </button>
              <button
                type="button"
                onClick={() => handleDelete(item.id)}
                aria-label="Видалити нотатку"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[var(--app-ink-muted)] hover:text-[var(--app-ink)] cursor-pointer shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
