import { dayKey } from '@/lib/dates';
import { getState, setState } from '@/state/data';

type Saved = Record<string, { day: string; y: number }>;
const KEY = 'todayScroll';

/**
 * How far down each book's Today page was scrolled, so switching books and
 * back returns to the same place. Only today's position counts: a new day
 * brings a new reading, which starts at the top.
 */
export function todayScrollFor(bookId: string): number {
  const saved = getState<Saved>(KEY, {})[bookId];
  return saved && saved.day === dayKey() ? saved.y : 0;
}

export function saveTodayScroll(bookId: string, y: number) {
  const today = dayKey();
  const all = getState<Saved>(KEY, {});
  // Drop other days' entries while we're here.
  const kept = Object.fromEntries(Object.entries(all).filter(([, v]) => v.day === today));
  setState(KEY, { ...kept, [bookId]: { day: today, y: Math.max(0, Math.round(y)) } });
}
