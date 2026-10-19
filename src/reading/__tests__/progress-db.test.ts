import { describe, expect, it, jest } from '@jest/globals';

import { ensureBuiltins, getBook, getSections, listBooks } from '@/books/books';
import { getDb } from '@/db/database';
import { currentStreak, isDoneToday, markComplete, readingStats, todayChunk } from '@/reading/progress';

// jest.mock is hoisted above the imports, so the factory loads the helper lazily.
jest.mock('expo-sqlite', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  openDatabaseSync: () => require('@/test-utils/node-sqlite').openNodeDatabase(),
}));

const NO_REST = [false, false, false, false, false, false, false];

describe('books and progress against a real database', () => {
  it('migrates and seeds Dei Verbum once, with foreign keys on', () => {
    expect(getDb().getFirstSync<{ foreign_keys: number }>('PRAGMA foreign_keys')?.foreign_keys).toBe(1);
    ensureBuiltins();
    ensureBuiltins();
    const books = listBooks();
    expect(books.map((b) => b.id)).toEqual(['dei-verbum']);
    expect(books[0].wordCount).toBeGreaterThan(4500);
    expect(books[0].hasArticles).toBe(true);
    expect(getSections('dei-verbum')).toHaveLength(26);
  });

  it('marks a day complete once, advancing the book and the streak', () => {
    const before = getBook('dei-verbum')!;
    const chunk = todayChunk(before, 15, '2026-10-19')!;
    expect(chunk.done).toBe(false);
    expect(chunk.startWord).toBe(0);
    expect(chunk.segments.length).toBeGreaterThan(0);

    markComplete('dei-verbum', '2026-10-19');
    markComplete('dei-verbum', '2026-10-19');

    const after = getBook('dei-verbum')!;
    expect(after.position).toBe(chunk.endWord);
    expect(isDoneToday('dei-verbum', '2026-10-19')).toBe(true);
    expect(todayChunk(after, 15, '2026-10-19')).toMatchObject({ done: true, startWord: 0, endWord: chunk.endWord });
    expect(currentStreak(NO_REST, '2026-10-19')).toBe(1);

    markComplete('dei-verbum', '2026-10-20');
    expect(currentStreak(NO_REST, '2026-10-20')).toBe(2);
    expect(readingStats(getBook('dei-verbum'), 15, NO_REST, '2026-10-20').totalWords).toBe(
      getBook('dei-verbum')!.position,
    );
  });
});
