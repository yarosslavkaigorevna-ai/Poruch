import { useCallback, useEffect, useRef, useState } from 'react';
import type { AvailabilityStatus, MemberId } from '../types';

const ACTIVITY_KEY_PREFIX = 'poruch_activity_';

interface StoredActivity {
  lastActiveAt: number;
  lastHiddenAt: number | null;
  autoEnabled: boolean;
  minSleepMinutes: number;
  autoPetStatus: boolean;
  schoolHoursEnabled: boolean;
  schoolStart: string;
  schoolEnd: string;
}

export interface DetectedSleepCandidate {
  bedtime: number;
  wakeTime: number;
  durationMs: number;
}

function defaultActivity(): StoredActivity {
  return {
    lastActiveAt: Date.now(),
    lastHiddenAt: null,
    autoEnabled: true,
    minSleepMinutes: 180,
    autoPetStatus: true,
    schoolHoursEnabled: true,
    schoolStart: '08:30',
    schoolEnd: '14:30',
  };
}

function readActivity(memberId: MemberId): StoredActivity {
  try {
    const raw = localStorage.getItem(ACTIVITY_KEY_PREFIX + memberId);
    if (raw) return { ...defaultActivity(), ...(JSON.parse(raw) as Partial<StoredActivity>) };
  } catch {
    // ignore
  }
  return defaultActivity();
}

function writeActivity(memberId: MemberId, data: StoredActivity) {
  try {
    localStorage.setItem(ACTIVITY_KEY_PREFIX + memberId, JSON.stringify(data));
  } catch {
    // ignore
  }
}

function isWithinHours(start: string, end: string): boolean {
  const now = new Date();
  const day = now.getDay(); // 0=Sun, 6=Sat
  if (day === 0 || day === 6) return false;
  const cur = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const s = (sh || 0) * 60 + (sm || 0);
  const e = (eh || 0) * 60 + (em || 0);
  return cur >= s && cur <= e;
}

function isNightTime(): boolean {
  const h = new Date().getHours();
  return h >= 23 || h < 7;
}

export function useSleepDetector(
  memberId: MemberId,
  onPingActivity: (at: number) => void,
  onSuggestStatus?: (status: AvailabilityStatus) => void
) {
  const [state, setState] = useState<StoredActivity>(() => readActivity(memberId));
  const [candidate, setCandidate] = useState<DetectedSleepCandidate | null>(null);
  const lastPingRef = useRef<number>(0);
  const suggestRef = useRef(onSuggestStatus);
  suggestRef.current = onSuggestStatus;

  useEffect(() => {
    const current = readActivity(memberId);
    setState(current);
    const now = Date.now();
    const gapOrigin = current.lastHiddenAt ?? current.lastActiveAt;
    const gapMs = now - gapOrigin;
    if (current.autoEnabled && gapMs >= current.minSleepMinutes * 60 * 1000 && gapMs <= 16 * 3600 * 1000) {
      setCandidate({ bedtime: gapOrigin, wakeTime: now, durationMs: gapMs });
    } else {
      setCandidate(null);
    }
  }, [memberId]);

  useEffect(() => {
    const recordInteraction = () => {
      const now = Date.now();
      setState((prev) => {
        const gapOrigin = prev.lastHiddenAt ?? prev.lastActiveAt;
        const gapMs = now - gapOrigin;
        // Avoid triggering a root re-render and localStorage write on every single keystroke
        if (prev.lastHiddenAt === null && gapMs < 15000) {
          return prev;
        }
        if (prev.autoEnabled && gapMs >= prev.minSleepMinutes * 60 * 1000 && gapMs <= 16 * 3600 * 1000) {
          setCandidate({ bedtime: gapOrigin, wakeTime: now, durationMs: gapMs });
        }
        // When returning to active interaction, automatically wake the pet if enabled
        if (prev.autoPetStatus && gapMs > 45000 && suggestRef.current) {
          if (prev.schoolHoursEnabled && isWithinHours(prev.schoolStart, prev.schoolEnd)) {
            suggestRef.current('school');
          } else {
            suggestRef.current('free');
          }
        }
        const next: StoredActivity = {
          ...prev,
          lastActiveAt: now,
          lastHiddenAt: null,
        };
        writeActivity(memberId, next);
        return next;
      });

      if (now - lastPingRef.current > 60000) {
        lastPingRef.current = now;
        onPingActivity(now);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        const now = Date.now();
        setState((prev) => {
          const next = { ...prev, lastHiddenAt: now };
          writeActivity(memberId, next);
          // Auto-reflect phone going idle/backgrounded on the virtual pet
          if (prev.autoPetStatus && suggestRef.current) {
            if (isNightTime()) {
              suggestRef.current('sleep');
            } else if (prev.schoolHoursEnabled && isWithinHours(prev.schoolStart, prev.schoolEnd)) {
              suggestRef.current('school');
            }
          }
          return next;
        });
      } else {
        recordInteraction();
      }
    };

    window.addEventListener('pointerdown', recordInteraction, { passive: true });
    window.addEventListener('keydown', recordInteraction, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('pointerdown', recordInteraction);
      window.removeEventListener('keydown', recordInteraction);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [memberId, onPingActivity]);

  const patchState = useCallback(
    (patch: Partial<StoredActivity>) => {
      setState((prev) => {
        const next = { ...prev, ...patch };
        writeActivity(memberId, next);
        return next;
      });
    },
    [memberId]
  );

  const dismissCandidate = useCallback(() => {
    setCandidate(null);
  }, []);

  return {
    lastActiveAt: state.lastActiveAt,
    autoEnabled: state.autoEnabled,
    minSleepMinutes: state.minSleepMinutes,
    autoPetStatus: state.autoPetStatus,
    schoolHoursEnabled: state.schoolHoursEnabled,
    schoolStart: state.schoolStart,
    schoolEnd: state.schoolEnd,
    candidate,
    setAutoEnabled: (v: boolean) => patchState({ autoEnabled: v }),
    setMinSleepMinutes: (v: number) => patchState({ minSleepMinutes: v }),
    setAutoPetStatus: (v: boolean) => patchState({ autoPetStatus: v }),
    setSchoolHoursEnabled: (v: boolean) => patchState({ schoolHoursEnabled: v }),
    setSchoolHours: (schoolStart: string, schoolEnd: string) => patchState({ schoolStart, schoolEnd }),
    dismissCandidate,
  };
}
