import { useEffect, useSyncExternalStore } from 'react';

import ReadingReminder, { type ReminderRule } from '../../modules/reading-reminder';
import { getBook, getCurrentBookId } from '@/books/books';
import { dayKey, type DayKey } from '@/lib/dates';
import { readOnDay } from '@/reading/progress';
import { useDataVersion } from '@/state/data';
import { getSettings, useSettings, type Settings } from '@/state/settings';

/** Opens the Today tab; the scheme is app.json's `scheme`. */
export const REMINDER_URL = 'tollelege://today';

/**
 * The reminder for the current settings: at the reminder time on reading
 * days, but not today once today's reading is done.
 */
export function reminderRule(
  settings: Settings,
  context: { today: DayKey; readToday: boolean; bookTitle: string | null },
): ReminderRule {
  const [hour, minute] = settings.reminderTime.split(':').map(Number);
  const what = context.bookTitle ?? 'your reading';
  return {
    hour,
    minute,
    restDays: settings.restDays,
    skipDay: context.readToday ? context.today : null,
    title: 'Time for today’s reading',
    body: `About ${settings.goalMinutes} minutes of ${what}.`,
    url: REMINDER_URL,
    soundUri: settings.alarmSoundUri,
  };
}

/** Where the alarm stands, as last reported by Android. */
export type ReminderState =
  /** No native module: this build of the app predates the alarm. */
  | { kind: 'unavailable' }
  /** Not yet set this session. */
  | { kind: 'pending' }
  /** `at` is the next ringing time (ms), or null if every day is a rest day. */
  | { kind: 'set'; at: number | null; readToday: boolean }
  | { kind: 'failed'; message: string };

let state: ReminderState = ReadingReminder ? { kind: 'pending' } : { kind: 'unavailable' };
let lastRule = '';
const listeners = new Set<() => void>();

function report(next: ReminderState) {
  state = next;
  listeners.forEach((l) => l());
}

/** Hands the current rule to Android, which keeps the next alarm set even with the app closed. */
export async function syncReminder(force = false): Promise<ReminderState> {
  if (!ReadingReminder) return state;
  const id = getCurrentBookId();
  const today = dayKey();
  const readToday = readOnDay(today);
  const rule = reminderRule(getSettings(), {
    today,
    readToday,
    bookTitle: id ? (getBook(id)?.title ?? null) : null,
  });
  // The day is part of the key, so the next alarm is recomputed each day.
  const key = `${today}|${JSON.stringify(rule)}`;
  if (!force && key === lastRule && state.kind === 'set') return state;
  lastRule = key;
  try {
    report({ kind: 'set', at: await ReadingReminder.configure(rule), readToday });
  } catch (e) {
    lastRule = '';
    report({ kind: 'failed', message: e instanceof Error ? e.message : String(e) });
  }
  return state;
}

/** Keeps the alarm in step with settings and reading: a new time, a rest day, today's reading done. */
export function useReminderSync() {
  const settings = useSettings();
  const version = useDataVersion();
  useEffect(() => {
    void syncReminder();
  }, [settings, version]);
}

export function useReminderState(): ReminderState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

/** Rings the alarm now, with the current text and sound, so the user can hear it. */
export async function testReminder() {
  if (!ReadingReminder) return;
  await syncReminder(true);
  await ReadingReminder.testNow();
}
