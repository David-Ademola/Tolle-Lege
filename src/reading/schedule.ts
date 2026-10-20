import { getBook, setCurrentBook } from '@/books/books';
import { dayKey, weekdayOf, type DayKey } from '@/lib/dates';
import { getState, setState } from '@/state/data';
import { getSettings } from '@/state/settings';

const APPLIED_KEY = 'scheduleAppliedDay';

/** The book the weekly schedule names for a day, if it is still in the library. */
export function scheduledBookId(day: DayKey = dayKey()): string | null {
  const id = getSettings().weeklySchedule[weekdayOf(day)];
  return id && getBook(id) ? id : null;
}

/**
 * On the first open of a day, makes that day's scheduled book the current
 * one. Runs once per day, so switching books by hand later that day sticks.
 */
export function applyScheduleOnce(day: DayKey = dayKey()) {
  if (getState<DayKey | null>(APPLIED_KEY, null) === day) return;
  setState(APPLIED_KEY, day);
  const id = scheduledBookId(day);
  if (id) setCurrentBook(id);
}
