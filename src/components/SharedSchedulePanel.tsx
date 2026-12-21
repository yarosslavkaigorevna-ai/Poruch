import React, { useMemo, useState } from 'react';
import { CalendarDays, Clock, Eye, Plus, Trash2 } from 'lucide-react';
import { SCHEDULE_CATEGORIES, WEEKDAYS_SHORT } from '../constants';
import type { MemberProfile, ScheduleCategory, ScheduleEntry } from '../types';

interface SharedSchedulePanelProps {
  schedule: ScheduleEntry[];
  me: MemberProfile;
  friend: MemberProfile;
  onAddEntry: (input: {
    dayOfWeek: number;
    startTime: string;
    endTime?: string;
    title: string;
    category: ScheduleCategory;
    note?: string;
  }) => void;
  onDeleteEntry: (id: string) => void;
}

function getTodayIsoWeekday(): number {
  const d = new Date().getDay();
  return d === 0 ? 7 : d;
}

function nowTimeHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const SharedSchedulePanel: React.FC<SharedSchedulePanelProps> = ({
  schedule,
  me,
  friend,
  onAddEntry,
  onDeleteEntry,
}) => {
  const todayDay = getTodayIsoWeekday();
  const [selectedDay, setSelectedDay] = useState<number>(todayDay);
  const [viewMode, setViewMode] = useState<'both' | 'me' | 'friend'>('both');
  const [showForm, setShowForm] = useState(false);

  const [titleDraft, setTitleDraft] = useState('');
  const [startDraft, setStartDraft] = useState('08:30');
  const [endDraft, setEndDraft] = useState('14:00');
  const [catDraft, setCatDraft] = useState<ScheduleCategory>('school');
  const [noteDraft, setNoteDraft] = useState('');

  const curTime = nowTimeHHMM();

  const sortByTime = (arr: ScheduleEntry[]) =>
    [...arr].sort((a, b) => a.startTime.localeCompare(b.startTime));

  const myDayItems = useMemo(
    () => sortByTime(schedule.filter((s) => s.ownerId === me.id && s.dayOfWeek === selectedDay)),
    [schedule, me.id, selectedDay]
  );

  const friendDayItems = useMemo(
    () => sortByTime(schedule.filter((s) => s.ownerId === friend.id && s.dayOfWeek === selectedDay)),
    [schedule, friend.id, selectedDay]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleDraft.trim()) return;
    onAddEntry({
      dayOfWeek: selectedDay,
      startTime: startDraft || '08:00',
      endTime: endDraft || undefined,
      title: titleDraft.trim(),
      category: catDraft,
      note: noteDraft.trim() || undefined,
    });
    setTitleDraft('');
    setNoteDraft('');
    setShowForm(false);
  };

  const selectedDayMeta = WEEKDAYS_SHORT.find((d) => d.day === selectedDay) || WEEKDAYS_SHORT[0];

  const renderEntryCard = (item: ScheduleEntry, onDelete?: (id: string) => void) => {
    const cat = SCHEDULE_CATEGORIES[item.category] || SCHEDULE_CATEGORIES.other;
    const isHappeningNow =
      selectedDay === todayDay &&
      item.startTime <= curTime &&
      (!item.endTime || curTime <= item.endTime);

    return (
      <div
        key={item.id}
        className="flex items-start justify-between gap-2.5 rounded-xl p-3"
        style={{
          backgroundColor: 'var(--app-surface-strong)',
          border: isHappeningNow ? `1.5px solid ${cat.color}` : '1px solid var(--app-border)',
        }}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num">
            <span
              className="inline-flex items-center gap-1 font-semibold"
              style={{ color: cat.color }}
            >
              <Clock className="h-3 w-3" />
              {item.startTime}
              {item.endTime ? `–${item.endTime}` : ''}
            </span>
            <span className="text-[var(--app-ink-muted)]">
              {cat.emoji} {cat.label}
            </span>
            {isHappeningNow && (
              <span
                className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-white"
                style={{ backgroundColor: cat.color }}
              >
                зараз
              </span>
            )}
          </div>
          <div className="mt-1 text-sm font-semibold leading-snug">{item.title}</div>
          {item.note && (
            <div className="mt-0.5 text-[11px] text-[var(--app-ink-muted)]">{item.note}</div>
          )}
        </div>

        {onDelete && (
          <button
            type="button"
            onClick={() => onDelete(item.id)}
            aria-label="Видалити заняття"
            className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg text-[var(--app-ink-muted)] hover:text-[var(--app-ink)] cursor-pointer shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  };

  const renderMySchedule = () => (
    <div
      className="rounded-2xl p-4 space-y-3"
      style={{ backgroundColor: 'var(--app-surface-muted)' }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-display text-sm font-bold truncate">
            Мій розклад ({me.name})
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-mono-num text-[var(--app-ink-muted)]">
            {myDayItems.length} подій
          </span>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="btn-accent inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold cursor-pointer"
          >
            <Plus className="h-3 w-3" />
            Додати
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl p-3 space-y-2.5"
          style={{ backgroundColor: 'var(--app-surface-strong)', border: '1px solid var(--app-accent)' }}
        >
          <div className="text-xs font-semibold">
            Нове заняття на {selectedDayMeta.full.toLowerCase()}
          </div>
          <input
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            maxLength={100}
            placeholder="Назва (напр. Школа, Англійська)"
            className="w-full min-h-[38px] rounded-xl px-3 text-xs outline-none"
            style={{ backgroundColor: 'var(--app-surface-muted)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
          />
          <select
            value={catDraft}
            onChange={(e) => setCatDraft(e.target.value as ScheduleCategory)}
            className="w-full min-h-[38px] rounded-xl px-3 text-xs outline-none cursor-pointer"
            style={{ backgroundColor: 'var(--app-surface-muted)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
          >
            {Object.entries(SCHEDULE_CATEGORIES).map(([k, v]) => (
              <option key={k} value={k}>
                {v.emoji} {v.label}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-[var(--app-ink-muted)]">
              Початок
              <input
                type="time"
                value={startDraft}
                onChange={(e) => setStartDraft(e.target.value)}
                className="mt-1 w-full min-h-[36px] rounded-xl px-2.5 text-xs font-mono-num outline-none"
                style={{ backgroundColor: 'var(--app-surface-muted)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
              />
            </label>
            <label className="text-[11px] text-[var(--app-ink-muted)]">
              Кінець
              <input
                type="time"
                value={endDraft}
                onChange={(e) => setEndDraft(e.target.value)}
                className="mt-1 w-full min-h-[36px] rounded-xl px-2.5 text-xs font-mono-num outline-none"
                style={{ backgroundColor: 'var(--app-surface-muted)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
              />
            </label>
          </div>
          <input
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            maxLength={140}
            placeholder="Нотатка (кабінет або деталі)"
            className="w-full min-h-[36px] rounded-xl px-3 text-xs outline-none"
            style={{ backgroundColor: 'var(--app-surface-muted)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[34px] rounded-xl px-3 text-xs font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--app-surface-muted)' }}
            >
              Скасувати
            </button>
            <button
              type="submit"
              className="btn-accent min-h-[34px] rounded-xl px-4 text-xs font-semibold cursor-pointer"
            >
              Зберегти
            </button>
          </div>
        </form>
      )}

      {myDayItems.length === 0 ? (
        <div className="py-6 text-center text-xs text-[var(--app-ink-muted)]">
          На цей день записів ще немає
        </div>
      ) : (
        <div className="space-y-2">
          {myDayItems.map((item) => renderEntryCard(item, onDeleteEntry))}
        </div>
      )}
    </div>
  );

  // Strictly read-only view for the friend's schedule — no add/edit/delete controls
  const renderFriendSchedule = () => (
    <div
      className="rounded-2xl p-4 space-y-3"
      style={{ backgroundColor: 'var(--app-surface-muted)' }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-display text-sm font-bold truncate">
            Розклад {friend.name}
          </div>
          <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[var(--app-ink-muted)]">
            <Eye className="h-3 w-3 shrink-0" />
            <span>Лише перегляд</span>
          </div>
        </div>
        <span className="text-[11px] font-mono-num text-[var(--app-ink-muted)] shrink-0">
          {friendDayItems.length} подій
        </span>
      </div>

      {friendDayItems.length === 0 ? (
        <div className="py-6 text-center text-xs text-[var(--app-ink-muted)]">
          На цей день записів ще немає
        </div>
      ) : (
        <div className="space-y-2">
          {friendDayItems.map((item) => renderEntryCard(item))}
        </div>
      )}
    </div>
  );

  return (
    <section className="surface-panel rounded-3xl p-4 sm:p-6 space-y-4">
      <div>
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 shrink-0" style={{ color: 'var(--app-accent)' }} />
          <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight">
            Спільний розклад
          </h2>
        </div>
        <p className="mt-0.5 text-xs text-[var(--app-ink-muted)]">
          Кожен веде лише свій розклад — розклад {friend.name} можна тільки бачити
        </p>
      </div>

      {/* Day of week selector */}
      <div className="grid grid-cols-7 gap-1.5">
        {WEEKDAYS_SHORT.map((d) => {
          const active = selectedDay === d.day;
          const isToday = todayDay === d.day;
          return (
            <button
              key={d.day}
              type="button"
              onClick={() => setSelectedDay(d.day)}
              className="relative flex min-h-[42px] flex-col items-center justify-center rounded-xl text-xs font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: active ? 'var(--app-accent)' : 'var(--app-surface-muted)',
                color: active ? 'var(--app-accent-ink)' : 'var(--app-ink)',
                border: isToday && !active ? '1px solid var(--app-accent)' : '1px solid transparent',
              }}
            >
              <span>{d.label}</span>
              {isToday && (
                <span
                  className="mt-0.5 h-1 w-1 rounded-full"
                  style={{ backgroundColor: active ? 'currentColor' : 'var(--app-accent)' }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* View switcher */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { key: 'both', label: 'Разом' },
            { key: 'me', label: `Мій (${me.name})` },
            { key: 'friend', label: friend.name },
          ] as const
        ).map((m) => (
          <button
            key={m.key}
            type="button"
            onClick={() => {
              setViewMode(m.key);
              if (m.key === 'friend') setShowForm(false);
            }}
            className="min-h-[34px] rounded-xl px-3 text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: viewMode === m.key ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
              color: viewMode === m.key ? 'var(--app-accent)' : 'var(--app-ink-muted)',
              border: viewMode === m.key ? '1px solid var(--app-accent)' : '1px solid transparent',
            }}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Schedule columns */}
      <div className={`grid grid-cols-1 gap-3.5 ${viewMode === 'both' ? 'md:grid-cols-2' : ''}`}>
        {(viewMode === 'both' || viewMode === 'me') && renderMySchedule()}
        {(viewMode === 'both' || viewMode === 'friend') && renderFriendSchedule()}
      </div>
    </section>
  );
};
