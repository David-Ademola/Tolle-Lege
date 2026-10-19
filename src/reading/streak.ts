import { addDays, weekdayOf, type DayKey } from '@/lib/dates';

export type Streak = { count: number; date: DayKey | null };

/** How far back to look across rest days for the previous streak day. */
const LOOKBACK_DAYS = 8;

/**
 * True when `prev` is the last day before `today` that counts: yesterday, or
 * an earlier day if only rest days lie between.
 */
export function continuesFrom(prev: DayKey, today: DayKey, restDays: boolean[]): boolean {
  let d = addDays(today, -1);
  for (let i = 0; i < LOOKBACK_DAYS; i++) {
    if (d === prev) return true;
    if (!restDays[weekdayOf(d)]) return false;
    d = addDays(d, -1);
  }
  return false;
}

/** Streak after a completion today. A second completion the same day changes nothing. */
export function afterCompletion(streak: Streak, today: DayKey, restDays: boolean[]): Streak {
  if (streak.date === today) return streak;
  const chained = streak.date !== null && continuesFrom(streak.date, today, restDays);
  return { count: chained ? streak.count + 1 : 1, date: today };
}

/** The streak to show today: still alive until an active day is missed. */
export function displayedStreak(streak: Streak, today: DayKey, restDays: boolean[]): number {
  if (!streak.date) return 0;
  if (streak.date === today || continuesFrom(streak.date, today, restDays)) return streak.count;
  return 0;
}
