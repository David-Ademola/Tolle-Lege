import { describe, expect, it, jest } from '@jest/globals';

import { BookWriter } from '@/books/book-writer';
import { ensureBuiltins, getCurrentBookId, removeBook, setCurrentBook } from '@/books/books';
import { weekdayOf } from '@/lib/dates';
import { applyScheduleOnce, scheduledBookId } from '@/reading/schedule';
import { updateSettings } from '@/state/settings';

// jest.mock is hoisted above the imports, so the factory loads the helper lazily.
jest.mock('expo-sqlite', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  openDatabaseSync: () => require('@/test-utils/node-sqlite').openNodeDatabase(),
}));

const MONDAY = '2026-10-19';
const TUESDAY = '2026-10-20';

describe('weekly schedule', () => {
  it('opens the scheduled book on the first open of the day only', async () => {
    ensureBuiltins();
    const writer = BookWriter.create({ title: 'Glaphyra', author: null });
    writer.append([{ text: 'Text.' }]);
    await writer.finish();
    const glaphyra = writer.bookId;

    const schedule: (string | null)[] = [null, null, null, null, null, null, null];
    schedule[weekdayOf(MONDAY)] = glaphyra;
    updateSettings({ weeklySchedule: schedule });
    setCurrentBook('dei-verbum');

    applyScheduleOnce(MONDAY);
    expect(getCurrentBookId()).toBe(glaphyra);

    // Switching by hand that day sticks.
    setCurrentBook('dei-verbum');
    applyScheduleOnce(MONDAY);
    expect(getCurrentBookId()).toBe('dei-verbum');

    // A day with nothing scheduled leaves the current book alone.
    applyScheduleOnce(TUESDAY);
    expect(getCurrentBookId()).toBe('dei-verbum');
  });

  it('skips a scheduled book that has been removed', async () => {
    const id = scheduledBookId(MONDAY)!;
    await removeBook(id);
    expect(scheduledBookId(MONDAY)).toBeNull();
  });
});
