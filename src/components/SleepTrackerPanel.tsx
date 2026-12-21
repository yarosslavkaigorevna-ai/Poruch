import React, { useMemo, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Moon,
  Plus,
  Sun,
  Trash2,
} from 'lucide-react';
import { formatDurationHours } from '../constants';
import type { DetectedSleepCandidate } from '../hooks/useSleepDetector';
import type { MemberProfile, SleepLog } from '../types';
import { evaluateSleepMood, SleepCompanionPet } from './SleepCompanionPet';

interface SleepTrackerPanelProps {
  sleepLogs: SleepLog[];
  me: MemberProfile;
  friend: MemberProfile;
  autoEnabled: boolean;
  minSleepMinutes: number;
  lastActiveAt: number;
  candidate: DetectedSleepCandidate | null;
  onSetAutoEnabled: (val: boolean) => void;
  onSetMinSleepMinutes: (min: number) => void;
  onDismissCandidate: () => void;
  onUpdateMe: (patch: Partial<Omit<MemberProfile, 'id' | 'online'>>) => void;
  onAddSleep: (log: Omit<SleepLog, 'id' | 'memberId'>) => void;
  onDeleteSleep: (id: string) => void;
}

const WEEKDAY_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];

function fmtHM(ts: number): string {
  return new Intl.DateTimeFormat('uk-UA', { hour: '2-digit', minute: '2-digit' }).format(new Date(ts));
}

function fmtShortDate(d: Date): string {
  return new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short' }).format(d);
}

function toDayKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getMondayOfWeek(offsetWeeks: number): Date {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const jsDay = now.getDay(); // 0=Sun..6=Sat
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday + offsetWeeks * 7);
  return monday;
}

function getHoursFromLogs(logs: SleepLog[]): number | null {
  if (logs.length === 0) return null;
  const totalMs = logs.reduce((acc, l) => acc + Math.max(0, l.wakeTime - l.bedtime), 0);
  return totalMs / 3600000;
}

function formatHourTick(h: number): string {
  return h === 0.5 ? '0.5' : String(h);
}

export const SleepTrackerPanel: React.FC<SleepTrackerPanelProps> = ({
  sleepLogs,
  me,
  friend,
  autoEnabled,
  minSleepMinutes,
  lastActiveAt,
  candidate,
  onSetAutoEnabled,
  onSetMinSleepMinutes,
  onDismissCandidate,
  onUpdateMe,
  onAddSleep,
  onDeleteSleep,
}) => {
  const [viewMode, setViewMode] = useState<'me' | 'friend' | 'both'>('me');
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  const [showManual, setShowManual] = useState(false);
  const [dateStr, setDateStr] = useState(() => toDayKey(Date.now()));
  const [bedTimeStr, setBedTimeStr] = useState('23:30');
  const [wakeTimeStr, setWakeTimeStr] = useState('07:30');
  const [quality, setQuality] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [note, setNote] = useState('');

  // Build 7 calendar days (Mon..Sun) for active week
  const weekDays = useMemo(() => {
    const monday = getMondayOfWeek(weekOffset);
    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      return {
        key: toDayKey(d.getTime()),
        weekday: WEEKDAY_SHORT[idx],
        dateNum: d.getDate(),
        date: d,
      };
    });
  }, [weekOffset]);

  const weekLabel = `${fmtShortDate(weekDays[0].date)} — ${fmtShortDate(weekDays[6].date)}`;

  const dayBuckets = useMemo(() => {
    const map = new Map<string, { me: SleepLog[]; friend: SleepLog[] }>();
    for (const wd of weekDays) {
      map.set(wd.key, { me: [], friend: [] });
    }
    for (const log of sleepLogs) {
      const k = toDayKey(log.wakeTime);
      const bucket = map.get(k);
      if (!bucket) continue;
      if (log.memberId === me.id) bucket.me.push(log);
      else bucket.friend.push(log);
    }
    return weekDays.map((wd) => {
      const b = map.get(wd.key)!;
      const meSorted = [...b.me].sort((x, y) => x.bedtime - y.bedtime);
      const frSorted = [...b.friend].sort((x, y) => x.bedtime - y.bedtime);
      return {
        ...wd,
        meLogs: meSorted,
        friendLogs: frSorted,
        meHours: getHoursFromLogs(meSorted),
        friendHours: getHoursFromLogs(frSorted),
        isToday: wd.key === toDayKey(Date.now()),
      };
    });
  }, [weekDays, sleepLogs, me.id]);

  // Compute weekly averages
  const meWeeklyDays = dayBuckets.filter((d) => d.meHours !== null);
  const friendWeeklyDays = dayBuckets.filter((d) => d.friendHours !== null);

  const meWeekAvg = meWeeklyDays.length
    ? meWeeklyDays.reduce((s, d) => s + (d.meHours || 0), 0) / meWeeklyDays.length
    : null;
  const friendWeekAvg = friendWeeklyDays.length
    ? friendWeeklyDays.reduce((s, d) => s + (d.friendHours || 0), 0) / friendWeeklyDays.length
    : null;

  // Resolve active chart scale ceiling (at least 10h; 12h if any night > 10h)
  const maxLoggedHours = useMemo(() => {
    let m = 10;
    for (const d of dayBuckets) {
      if ((d.meHours || 0) > m) m = d.meHours || m;
      if ((d.friendHours || 0) > m) m = d.friendHours || m;
    }
    return m > 10 ? Math.ceil(m / 2) * 2 : 10;
  }, [dayBuckets]);

  const yTicks = useMemo(() => {
    const base = maxLoggedHours > 10 ? [12, 10, 8, 6, 4, 2, 0.5] : [10, 8, 6, 4, 2, 0.5];
    return base.filter((t) => t <= maxLoggedHours);
  }, [maxLoggedHours]);

  // Active day for pet showcase (defaults to latest logged day in week, or weekly avg if none)
  const activeDay = useMemo(() => {
    if (selectedDayKey) {
      return dayBuckets.find((d) => d.key === selectedDayKey) || null;
    }
    if (viewMode === 'friend') {
      return [...dayBuckets].reverse().find((d) => d.friendHours !== null) || null;
    }
    return [...dayBuckets].reverse().find((d) => d.meHours !== null) || null;
  }, [selectedDayKey, dayBuckets, viewMode]);

  const buildPetDetailLine = (
    whoLogs: SleepLog[],
    whoHours: number | null,
    weekAvg: number | null,
    isDaySelected: boolean
  ) => {
    if (whoHours !== null && whoLogs.length > 0) {
      const first = whoLogs[0];
      const last = whoLogs[whoLogs.length - 1];
      const prefix = activeDay ? `${activeDay.weekday} · ` : '';
      return `${prefix}${fmtHM(first.bedtime)} → ${fmtHM(last.wakeTime)} · ${formatDurationHours(whoHours * 3600000)}`;
    }
    if (isDaySelected) {
      return `${activeDay?.weekday || ''} · Немає запису за цей день`;
    }
    if (weekAvg !== null) {
      return `Середнє за тиждень: ${formatDurationHours(weekAvg * 3600000)}`;
    }
    return 'Натисни «Я лягаю спати» або додай вручну';
  };

  const mePetHours = activeDay ? activeDay.meHours : meWeekAvg;
  const friendPetHours = activeDay ? activeDay.friendHours : friendWeekAvg;

  const handleSleepToggle = () => {
    const now = Date.now();
    if (!me.isSleeping) {
      onUpdateMe({ isSleeping: true, sleepStartedAt: now, status: 'sleep' });
    } else {
      const started = me.sleepStartedAt || now - 7 * 3600 * 1000;
      const wake = Math.max(started + 60000, now);
      onAddSleep({
        bedtime: started,
        wakeTime: wake,
        quality: 4,
        source: 'quick',
        note: 'Позначено в застосунку',
      });
      onUpdateMe({ isSleeping: false, sleepStartedAt: null, status: 'free' });
    }
  };

  const handleConfirmCandidate = () => {
    if (!candidate) return;
    onAddSleep({
      bedtime: candidate.bedtime,
      wakeTime: candidate.wakeTime,
      quality: 4,
      source: 'auto',
      note: 'Визначено за паузою активності',
    });
    onDismissCandidate();
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const [y, m, d] = dateStr.split('-').map(Number);
    const [bh, bm] = bedTimeStr.split(':').map(Number);
    const [wh, wm] = wakeTimeStr.split(':').map(Number);
    const wakeDate = new Date(y || 2026, (m || 1) - 1, d || 1, wh || 7, wm || 30, 0, 0);
    const bedDate = new Date(wakeDate);
    bedDate.setHours(bh || 23, bm || 30, 0, 0);
    if (bedDate.getTime() >= wakeDate.getTime()) {
      bedDate.setDate(bedDate.getDate() - 1);
    }
    onAddSleep({
      bedtime: bedDate.getTime(),
      wakeTime: wakeDate.getTime(),
      quality,
      source: 'manual',
      note: note.trim(),
    });
    setSelectedDayKey(toDayKey(wakeDate.getTime()));
    setNote('');
    setShowManual(false);
  };

  const barHeightPct = (hours: number) => Math.max(4, Math.min(100, (hours / maxLoggedHours) * 100));

  return (
    <section className="surface-panel rounded-3xl p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">Трекер сну</h2>
          <div className="mt-0.5 text-xs text-[var(--app-ink-muted)] tabular-nums">
            Норма 8 год · авто-контроль за активністю · остання дія о {fmtHM(lastActiveAt)}
          </div>
        </div>

        <button
          type="button"
          onClick={handleSleepToggle}
          className="btn-accent inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-semibold whitespace-nowrap cursor-pointer"
        >
          {me.isSleeping ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {me.isSleeping ? 'Я прокинувся(-лась)' : 'Я лягаю спати'}
        </button>
      </div>

      {/* Auto-detected candidate banner */}
      {candidate && (
        <div
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
          style={{
            backgroundColor: 'var(--app-accent-soft)',
            border: '1px solid var(--app-accent)',
          }}
        >
          <div className="text-xs">
            <div className="font-semibold">Виявлено паузу активності — можливо, ти спав(-ла)</div>
            <div className="mt-0.5 text-[var(--app-ink-muted)] tabular-nums">
              {fmtHM(candidate.bedtime)} → {fmtHM(candidate.wakeTime)} · {formatDurationHours(candidate.durationMs)}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleConfirmCandidate}
              className="btn-accent min-h-[36px] rounded-xl px-3.5 text-xs font-semibold cursor-pointer"
            >
              Зберегти сон
            </button>
            <button
              type="button"
              onClick={onDismissCandidate}
              className="min-h-[36px] rounded-xl px-3 text-xs text-[var(--app-ink-muted)] cursor-pointer"
              style={{ backgroundColor: 'var(--app-surface-strong)' }}
            >
              Пропустити
            </button>
          </div>
        </div>
      )}

      {/* View mode switcher (Me / Friend / Both) */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div
          className="inline-grid grid-cols-3 gap-1 rounded-2xl p-1"
          style={{ backgroundColor: 'var(--app-surface-muted)' }}
        >
          {[
            { key: 'me' as const, label: me.name },
            { key: 'friend' as const, label: friend.name },
            { key: 'both' as const, label: 'Разом' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setViewMode(tab.key);
                setSelectedDayKey(null);
              }}
              className="min-h-[36px] rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              style={
                viewMode === tab.key
                  ? { backgroundColor: 'var(--app-surface-strong)', color: 'var(--app-ink)' }
                  : { color: 'var(--app-ink-muted)' }
              }
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Week navigation */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setWeekOffset((w) => w - 1);
              setSelectedDayKey(null);
            }}
            aria-label="Попередній тиждень"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl cursor-pointer"
            style={{ backgroundColor: 'var(--app-surface-muted)' }}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[126px] text-center text-xs font-medium tabular-nums">
            {weekOffset === 0 ? `Цей тиждень · ${weekLabel}` : weekLabel}
          </span>
          <button
            type="button"
            onClick={() => {
              setWeekOffset((w) => Math.min(0, w + 1));
              setSelectedDayKey(null);
            }}
            disabled={weekOffset === 0}
            aria-label="Наступний тиждень"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl cursor-pointer disabled:opacity-40"
            style={{ backgroundColor: 'var(--app-surface-muted)' }}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Interactive Online Companion Pet Showcase (NOT static photo avatar) */}
      <div className="mb-5">
        {viewMode === 'both' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <SleepCompanionPet
              petKind={me.petKind}
              petName={me.petName}
              ownerName={me.name}
              hours={mePetHours}
              detailLine={buildPetDetailLine(
                activeDay?.meLogs || [],
                activeDay?.meHours ?? null,
                meWeekAvg,
                Boolean(selectedDayKey)
              )}
              compact
            />
            <SleepCompanionPet
              petKind={friend.petKind}
              petName={friend.petName}
              ownerName={friend.name}
              hours={friendPetHours}
              detailLine={buildPetDetailLine(
                activeDay?.friendLogs || [],
                activeDay?.friendHours ?? null,
                friendWeekAvg,
                Boolean(selectedDayKey)
              )}
              compact
            />
          </div>
        ) : viewMode === 'friend' ? (
          <SleepCompanionPet
            petKind={friend.petKind}
            petName={friend.petName}
            ownerName={friend.name}
            hours={friendPetHours}
            detailLine={buildPetDetailLine(
              activeDay?.friendLogs || [],
              activeDay?.friendHours ?? null,
              friendWeekAvg,
              Boolean(selectedDayKey)
            )}
          />
        ) : (
          <SleepCompanionPet
            petKind={me.petKind}
            petName={me.petName}
            ownerName={me.name}
            hours={mePetHours}
            detailLine={buildPetDetailLine(
              activeDay?.meLogs || [],
              activeDay?.meHours ?? null,
              meWeekAvg,
              Boolean(selectedDayKey)
            )}
          />
        )}
      </div>

      {/* Weekly Bar Chart with explicit 0.5h – 10h/12h vertical axis and 8h norm line */}
      <div className="rounded-2xl p-4 mb-5" style={{ backgroundColor: 'var(--app-surface-muted)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="text-xs font-semibold">
            Діаграма сну за тиждень
            {viewMode !== 'both' && (
              <span className="font-normal text-[var(--app-ink-muted)]">
                {' '}· {viewMode === 'me' ? me.name : friend.name}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--app-ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: '#3f8c68' }} />
              8+ год
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: '#b9894a' }} />
              6–7.9 год
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: '#252830' }} />
              &lt;6 год
            </span>
          </div>
        </div>

        <div className="flex gap-2.5">
          {/* Y-axis scale */}
          <div className="relative h-[200px] w-10 shrink-0 text-right font-mono-num text-[10px] text-[var(--app-ink-muted)]">
            {yTicks.map((tick) => {
              const bottomPct = (tick / maxLoggedHours) * 100;
              return (
                <span
                  key={tick}
                  className="absolute right-0 translate-y-1/2 whitespace-nowrap"
                  style={{
                    bottom: `${bottomPct}%`,
                    fontWeight: tick === 8 ? 700 : 400,
                    color: tick === 8 ? '#3f8c68' : undefined,
                  }}
                >
                  {formatHourTick(tick)}г
                </span>
              );
            })}
          </div>

          {/* Plot area */}
          <div className="relative flex-1 h-[200px]">
            {/* Horizontal grid lines */}
            {yTicks.map((tick) => {
              const bottomPct = (tick / maxLoggedHours) * 100;
              const isGoal = tick === 8;
              return (
                <div
                  key={tick}
                  className="pointer-events-none absolute left-0 right-0"
                  style={{
                    bottom: `${bottomPct}%`,
                    borderTop: isGoal
                      ? '1.5px dashed #3f8c68'
                      : '1px solid var(--app-border)',
                    opacity: isGoal ? 0.9 : 0.6,
                  }}
                >
                  {isGoal && (
                    <span
                      className="absolute -top-4 right-0 text-[10px] font-semibold px-1.5 rounded"
                      style={{ backgroundColor: 'var(--app-surface-muted)', color: '#3f8c68' }}
                    >
                      Норма 8 год
                    </span>
                  )}
                </div>
              );
            })}

            {/* 7 Day bar columns */}
            <div className="relative z-10 grid grid-cols-7 gap-1.5 sm:gap-2.5 h-full items-end">
              {dayBuckets.map((day) => {
                const isSelected = activeDay?.key === day.key;
                const singleHours = viewMode === 'friend' ? day.friendHours : day.meHours;
                const singleMeta = evaluateSleepMood(singleHours);
                const meMeta = evaluateSleepMood(day.meHours);
                const frMeta = evaluateSleepMood(day.friendHours);

                return (
                  <button
                    key={day.key}
                    type="button"
                    onClick={() => setSelectedDayKey(day.key)}
                    className="group relative flex h-full flex-col items-center justify-end cursor-pointer outline-none"
                    title={`${day.weekday} ${day.dateNum}`}
                  >
                    {viewMode === 'both' ? (
                      <div className="flex w-full h-full items-end justify-center gap-1 px-0.5">
                        {/* My bar */}
                        <div className="flex h-full w-1/2 max-w-[18px] flex-col items-center justify-end">
                          {day.meHours !== null ? (
                            <div
                              className="w-full rounded-t-lg transition-all"
                              style={{
                                height: `${barHeightPct(day.meHours)}%`,
                                backgroundColor: meMeta.barColor,
                                opacity: isSelected ? 1 : 0.85,
                                boxShadow: isSelected ? '0 0 0 2px var(--app-surface-strong)' : undefined,
                              }}
                              title={`${me.name}: ${day.meHours.toFixed(1)} год`}
                            />
                          ) : (
                            <div className="h-[3px] w-full rounded bg-[var(--app-border)] opacity-50" />
                          )}
                        </div>
                        {/* Friend bar */}
                        <div className="flex h-full w-1/2 max-w-[18px] flex-col items-center justify-end">
                          {day.friendHours !== null ? (
                            <div
                              className="w-full rounded-t-lg transition-all"
                              style={{
                                height: `${barHeightPct(day.friendHours)}%`,
                                backgroundColor: frMeta.barColor,
                                backgroundImage:
                                  'repeating-linear-gradient(45deg, rgba(255,255,255,0.18) 0, rgba(255,255,255,0.18) 3px, transparent 3px, transparent 6px)',
                                opacity: isSelected ? 1 : 0.82,
                              }}
                              title={`${friend.name}: ${day.friendHours.toFixed(1)} год`}
                            />
                          ) : (
                            <div className="h-[3px] w-full rounded bg-[var(--app-border)] opacity-50" />
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-end">
                        {singleHours !== null ? (
                          <>
                            <span className="mb-1 text-[10px] font-mono-num font-semibold text-[var(--app-ink)]">
                              {singleHours % 1 === 0 ? singleHours.toFixed(0) : singleHours.toFixed(1)}
                            </span>
                            <div
                              className="w-full max-w-[34px] rounded-t-xl transition-all"
                              style={{
                                height: `${barHeightPct(singleHours)}%`,
                                backgroundColor: singleMeta.barColor,
                                boxShadow: isSelected ? '0 0 0 2px var(--app-accent)' : undefined,
                                opacity: isSelected ? 1 : 0.88,
                              }}
                            />
                          </>
                        ) : (
                          <div className="h-[4px] w-full max-w-[26px] rounded-full bg-[var(--app-border-strong)] opacity-35" />
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* X-axis day labels */}
        <div className="mt-2 flex gap-2.5">
          <div className="w-10 shrink-0" />
          <div className="grid flex-1 grid-cols-7 gap-1.5 sm:gap-2.5">
            {dayBuckets.map((day) => {
              const isSelected = activeDay?.key === day.key;
              return (
                <button
                  key={day.key}
                  type="button"
                  onClick={() => setSelectedDayKey(day.key)}
                  className="flex flex-col items-center rounded-xl py-1 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: isSelected ? 'var(--app-surface-strong)' : 'transparent',
                  }}
                >
                  <span
                    className="text-[11px] font-semibold"
                    style={{ color: day.isToday ? 'var(--app-accent)' : 'var(--app-ink)' }}
                  >
                    {day.weekday}
                  </span>
                  <span className="text-[10px] font-mono-num text-[var(--app-ink-muted)]">
                    {day.dateNum}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {viewMode === 'both' && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11px] text-[var(--app-ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-sm" style={{ backgroundColor: '#3f8c68' }} />
              {me.name} (суцільний)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-4 rounded-sm"
                style={{
                  backgroundColor: '#3f8c68',
                  backgroundImage:
                    'repeating-linear-gradient(45deg, rgba(255,255,255,0.32) 0, rgba(255,255,255,0.32) 3px, transparent 3px, transparent 6px)',
                }}
              />
              {friend.name} (зі штрихом)
            </span>
          </div>
        )}
      </div>

      {/* Weekly bedtime / wake-up / duration summary table for both friends */}
      <div className="mb-5 rounded-2xl p-4" style={{ backgroundColor: 'var(--app-surface-muted)' }}>
        <div className="text-xs font-semibold mb-2.5">Розклад сну за тиждень (хто коли ліг і прокинувся)</div>
        <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
          {dayBuckets.map((day) => {
            const hasAny = day.meLogs.length > 0 || day.friendLogs.length > 0;
            const meMeta = evaluateSleepMood(day.meHours);
            const frMeta = evaluateSleepMood(day.friendHours);
            return (
              <div
                key={day.key}
                className="grid grid-cols-1 sm:grid-cols-[72px_1fr_1fr] gap-2 py-2.5 text-xs items-center"
                style={{ borderColor: 'var(--app-border)', opacity: hasAny ? 1 : 0.58 }}
              >
                <div className="font-semibold tabular-nums">
                  {day.weekday}, {day.dateNum}
                </div>

                {/* My row */}
                <div className="flex items-center justify-between gap-2 sm:pr-3">
                  <span className="text-[var(--app-ink-muted)] truncate">{me.name}</span>
                  {day.meLogs.length > 0 ? (
                    <span className="font-mono-num text-[11px] tabular-nums text-right">
                      {fmtHM(day.meLogs[0].bedtime)} → {fmtHM(day.meLogs[day.meLogs.length - 1].wakeTime)}{' '}
                      <strong style={{ color: meMeta.accentColor }}>
                        {formatDurationHours((day.meHours || 0) * 3600000)}
                      </strong>
                    </span>
                  ) : (
                    <span className="text-[11px] text-[var(--app-ink-muted)]">—</span>
                  )}
                </div>

                {/* Friend row */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--app-ink-muted)] truncate">{friend.name}</span>
                  {day.friendLogs.length > 0 ? (
                    <span className="font-mono-num text-[11px] tabular-nums text-right">
                      {fmtHM(day.friendLogs[0].bedtime)} → {fmtHM(day.friendLogs[day.friendLogs.length - 1].wakeTime)}{' '}
                      <strong style={{ color: frMeta.accentColor }}>
                        {formatDurationHours((day.friendHours || 0) * 3600000)}
                      </strong>
                    </span>
                  ) : (
                    <span className="text-[11px] text-[var(--app-ink-muted)]">—</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Auto-detection settings + manual add */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => onSetAutoEnabled(!autoEnabled)}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3 py-1.5 font-medium cursor-pointer"
            style={{
              backgroundColor: autoEnabled ? 'var(--app-accent-soft)' : 'var(--app-surface-muted)',
              color: 'var(--app-ink)',
              border: autoEnabled ? '1px solid var(--app-accent)' : '1px solid var(--app-border)',
            }}
          >
            <Activity className="h-3.5 w-3.5" style={{ color: autoEnabled ? 'var(--app-accent)' : undefined }} />
            Авто-зчитування: {autoEnabled ? 'Увімкнено' : 'Вимкнено'}
          </button>

          <select
            value={minSleepMinutes}
            onChange={(e) => onSetMinSleepMinutes(Number(e.target.value))}
            aria-label="Мінімальна пауза активності"
            className="min-h-[38px] rounded-xl px-3 py-1.5 text-xs outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--app-surface-muted)',
              border: '1px solid var(--app-border)',
              color: 'var(--app-ink)',
            }}
          >
            <option value={180}>Пауза від 3 год</option>
            <option value={240}>Пауза від 4 год</option>
            <option value={300}>Пауза від 5 год</option>
            <option value={30}>Денний сон від 30 хв</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowManual((v) => !v)}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-medium cursor-pointer"
          style={{
            backgroundColor: 'var(--app-surface-strong)',
            border: '1px solid var(--app-border)',
            color: 'var(--app-ink)',
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          Додати вручну
        </button>
      </div>

      {showManual && (
        <form
          onSubmit={handleManualAdd}
          className="mb-5 grid grid-cols-2 sm:grid-cols-12 gap-2.5 rounded-2xl p-4"
          style={{ backgroundColor: 'var(--app-surface-muted)' }}
        >
          <label className="col-span-2 sm:col-span-3 flex flex-col gap-1 text-[11px] text-[var(--app-ink-muted)]">
            Дата пробудження
            <input
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="min-h-[40px] rounded-xl px-3 text-sm outline-none"
              style={{ backgroundColor: 'var(--app-surface-strong)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
            />
          </label>
          <label className="sm:col-span-2 flex flex-col gap-1 text-[11px] text-[var(--app-ink-muted)]">
            Лягла(-я) спати
            <input
              type="time"
              value={bedTimeStr}
              onChange={(e) => setBedTimeStr(e.target.value)}
              className="min-h-[40px] rounded-xl px-2.5 text-sm outline-none"
              style={{ backgroundColor: 'var(--app-surface-strong)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
            />
          </label>
          <label className="sm:col-span-2 flex flex-col gap-1 text-[11px] text-[var(--app-ink-muted)]">
            Прокинулась(-вся)
            <input
              type="time"
              value={wakeTimeStr}
              onChange={(e) => setWakeTimeStr(e.target.value)}
              className="min-h-[40px] rounded-xl px-2.5 text-sm outline-none"
              style={{ backgroundColor: 'var(--app-surface-strong)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
            />
          </label>
          <label className="col-span-2 sm:col-span-2 flex flex-col gap-1 text-[11px] text-[var(--app-ink-muted)]">
            Якість
            <select
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
              className="min-h-[40px] rounded-xl px-2.5 text-sm outline-none"
              style={{ backgroundColor: 'var(--app-surface-strong)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
            >
              <option value={5}>5 / 5</option>
              <option value={4}>4 / 5</option>
              <option value={3}>3 / 5</option>
              <option value={2}>2 / 5</option>
              <option value={1}>1 / 5</option>
            </select>
          </label>
          <label className="col-span-2 sm:col-span-3 flex flex-col gap-1 text-[11px] text-[var(--app-ink-muted)]">
            Нотатка
            <div className="flex gap-2">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Сон, настрій..."
                className="min-w-0 flex-1 min-h-[40px] rounded-xl px-3 text-sm outline-none"
                style={{ backgroundColor: 'var(--app-surface-strong)', color: 'var(--app-ink)', border: '1px solid var(--app-border)' }}
              />
              <button type="submit" className="btn-accent min-h-[40px] rounded-xl px-3.5 text-xs font-semibold cursor-pointer">
                Ок
              </button>
            </div>
          </label>
        </form>
      )}

      {/* Recent raw logs with delete action */}
      <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
        {sleepLogs.slice(0, 10).map((log) => {
          const isMine = log.memberId === me.id;
          const hours = (log.wakeTime - log.bedtime) / 3600000;
          const mood = evaluateSleepMood(hours);
          const srcLabel = log.source === 'auto' ? 'Авто' : log.source === 'quick' ? 'Таймер' : 'Вручну';
          return (
            <div key={log.id} className="flex items-center justify-between gap-3 py-2.5" style={{ borderColor: 'var(--app-border)' }}>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-xs tabular-nums">
                  <span className="font-semibold" style={{ color: mood.accentColor }}>
                    {formatDurationHours(log.wakeTime - log.bedtime)}
                  </span>
                  <span aria-hidden="true" className="text-[var(--app-ink-muted)]">·</span>
                  <span className="font-medium" style={{ color: mood.accentColor }}>
                    {mood.label}
                  </span>
                  <span aria-hidden="true" className="text-[var(--app-ink-muted)]">·</span>
                  <span className="font-mono-num text-[var(--app-ink-muted)]">
                    {fmtHM(log.bedtime)} → {fmtHM(log.wakeTime)}
                  </span>
                  <span aria-hidden="true" className="text-[var(--app-ink-muted)]">·</span>
                  <span className="text-[var(--app-ink-muted)]">{isMine ? me.name : friend.name}</span>
                  <span aria-hidden="true" className="text-[var(--app-ink-muted)]">·</span>
                  <span className="text-[var(--app-ink-muted)]">{srcLabel}</span>
                </div>
                {log.note && <div className="mt-0.5 text-[11px] text-[var(--app-ink-muted)]">{log.note}</div>}
              </div>
              {isMine && (
                <button
                  type="button"
                  onClick={() => onDeleteSleep(log.id)}
                  aria-label="Видалити запис сну"
                  className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[var(--app-ink-muted)] hover:text-[var(--app-ink)] cursor-pointer shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
