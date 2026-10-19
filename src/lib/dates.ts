/** A local calendar day, "YYYY-MM-DD". */
export type DayKey = string;

export function dayKey(date: Date = new Date()): DayKey {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Noon local time, so adding days never trips over a DST change. */
export function fromDayKey(key: DayKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(key: DayKey, n: number): DayKey {
  const date = fromDayKey(key);
  date.setDate(date.getDate() + n);
  return dayKey(date);
}

/** 0 = Sunday, like `Date#getDay()`. */
export function weekdayOf(key: DayKey): number {
  return fromDayKey(key).getDay();
}

/** Day of the year, 1-based. */
export function dayOfYear(date: Date = new Date()): number {
  const start = new Date(date.getFullYear(), 0, 0, 12);
  const noon = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  return Math.round((noon.getTime() - start.getTime()) / 86_400_000);
}
