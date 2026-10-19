import { addDays, weekdayOf, type DayKey } from '@/lib/dates';
import { WORDS_PER_MINUTE } from '@/text/words';

/** Number of most recent reading days averaged for pace. */
const PACE_DAYS = 14;

/** Average words per reading day over the last 14 days with any reading. */
export function wordsPerDay(dailyWords: { day: DayKey; words: number }[], goalMinutes: number): number {
  const active = dailyWords
    .filter((d) => d.words > 0)
    .sort((a, b) => (a.day < b.day ? 1 : -1))
    .slice(0, PACE_DAYS);
  if (active.length === 0) return goalMinutes * WORDS_PER_MINUTE;
  return active.reduce((sum, d) => sum + d.words, 0) / active.length;
}

/**
 * The day the last words will be read, counting only non-rest days, starting
 * from `firstDay` (today, or tomorrow if today's reading is already done).
 */
export function projectedFinish(
  remainingWords: number,
  pace: number,
  firstDay: DayKey,
  restDays: boolean[],
): DayKey | null {
  if (remainingWords <= 0 || pace <= 0 || restDays.every(Boolean)) return null;
  let daysNeeded = Math.ceil(remainingWords / pace);
  let d = firstDay;
  for (;;) {
    if (!restDays[weekdayOf(d)]) {
      daysNeeded--;
      if (daysNeeded === 0) return d;
    }
    d = addDays(d, 1);
  }
}
