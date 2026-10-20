import { describe, expect, it, jest } from '@jest/globals';

import { ensureBuiltins } from '@/books/books';
import { markComplete, readOnDay } from '@/reading/progress';
import { REMINDER_URL, reminderRule } from '@/reminder/reminder';
import { defaultSettings } from '@/state/settings';

// jest.mock is hoisted above the imports, so the factory loads the helper lazily.
jest.mock('expo-sqlite', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  openDatabaseSync: () => require('@/test-utils/node-sqlite').openNodeDatabase(),
}));

const TODAY = '2026-10-20';

describe('daily reminder rule', () => {
  it('rings at the reminder time on reading days, skipping rest days', () => {
    const rule = reminderRule(defaultSettings, { today: TODAY, readToday: false, bookTitle: 'Dei Verbum' });
    expect(rule).toMatchObject({
      hour: 19,
      minute: 0,
      restDays: [true, false, false, false, false, false, false],
      skipDay: null,
      body: 'About 15 minutes of Dei Verbum.',
      url: REMINDER_URL,
      soundUri: null,
    });
  });

  it('skips today once today’s reading is done', () => {
    const rule = reminderRule(
      { ...defaultSettings, reminderTime: '06:45', alarmSoundUri: 'file:///data/files/alarm-sounds/bell.mp3' },
      { today: TODAY, readToday: true, bookTitle: null },
    );
    expect(rule).toMatchObject({
      hour: 6,
      minute: 45,
      skipDay: TODAY,
      body: 'About 15 minutes of your reading.',
      soundUri: 'file:///data/files/alarm-sounds/bell.mp3',
    });
  });

  it('counts a day as read once any book is marked complete', () => {
    ensureBuiltins();
    expect(readOnDay(TODAY)).toBe(false);
    markComplete('dei-verbum', TODAY);
    expect(readOnDay(TODAY)).toBe(true);
    expect(readOnDay('2026-10-21')).toBe(false);
  });
});
