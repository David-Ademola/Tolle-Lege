import { useSyncExternalStore } from 'react';

import { getDb } from '@/db/database';
import { highlightColors } from '@/theme/tokens';

export type Appearance = 'system' | 'light' | 'dark';

export const GOAL_CHOICES = [10, 15, 20, 30, 45, 60] as const;
export type GoalMinutes = (typeof GOAL_CHOICES)[number];

export const TEXT_SIZE = { min: 0.9, max: 1.5, step: 0.05 } as const;
export const LINE_SPACING = { min: 1.5, max: 2.3, step: 0.1 } as const;
export const SIDE_MARGIN = { min: 0, max: 40, step: 4 } as const;
export const HIGHLIGHT_LABEL_MAX = 14;

/** Weekday arrays are indexed like `Date#getDay()`: 0 = Sunday. */
export type Settings = {
  goalMinutes: GoalMinutes;
  /** "HH:MM", 24-hour. */
  reminderTime: string;
  /** Copied into app storage when the user picks an alarm sound. */
  alarmSoundUri: string | null;
  alarmSoundName: string | null;
  appearance: Appearance;
  /** Reading text size in rem. */
  textSize: number;
  lineSpacing: number;
  /** Side margins of the reading column, in px. */
  sideMargin: number;
  restDays: boolean[];
  highlightLabels: string[];
  /** Book id read on each weekday, or null for none. */
  weeklySchedule: (string | null)[];
};

export const defaultSettings: Settings = {
  goalMinutes: 15,
  reminderTime: '19:00',
  alarmSoundUri: null,
  alarmSoundName: null,
  appearance: 'system',
  textSize: 1.1,
  lineSpacing: 1.8,
  sideMargin: 16,
  restDays: [true, false, false, false, false, false, false],
  highlightLabels: highlightColors.map((c) => c.name),
  weeklySchedule: [null, null, null, null, null, null, null],
};

let current: Settings | null = null;
const listeners = new Set<() => void>();

function load(): Settings {
  const row = getDb().getFirstSync<{ json: string }>('SELECT json FROM settings WHERE id = 1');
  if (!row) return defaultSettings;
  try {
    return { ...defaultSettings, ...(JSON.parse(row.json) as Partial<Settings>) };
  } catch {
    return defaultSettings;
  }
}

export function getSettings(): Settings {
  if (!current) current = load();
  return current;
}

export function updateSettings(patch: Partial<Settings>) {
  current = { ...getSettings(), ...patch };
  getDb().runSync(
    'INSERT INTO settings (id, json) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json',
    JSON.stringify(current),
  );
  listeners.forEach((l) => l());
}

/** Re-read from disk, e.g. after a backup is restored. */
export function reloadSettings() {
  current = load();
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, getSettings);
}
