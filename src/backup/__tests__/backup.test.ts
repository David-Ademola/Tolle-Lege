import { describe, expect, it, jest } from '@jest/globals';

import { BackupError, bookParagraphs, buildBackup, readBackup, resetProgress, restoreBackup } from '@/backup/backup';
import { addBookmark, listBookmarks } from '@/books/bookmarks';
import { BookWriter } from '@/books/book-writer';
import { ensureBuiltins, getSections, listBooks, moveBook, removeBook } from '@/books/books';
import { applyHighlight, listHighlights } from '@/books/highlights';
import { getDb } from '@/db/database';
import { currentStreak, markComplete, readingStats } from '@/reading/progress';
import { getLastRead, saveLastRead } from '@/reading/positions';
import { getSettings, updateSettings } from '@/state/settings';

// jest.mock is hoisted above the imports, so the factory loads the helper lazily.
jest.mock('expo-sqlite', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  openDatabaseSync: () => require('@/test-utils/node-sqlite').openNodeDatabase(),
}));

const DAY = '2026-10-20';
const rows = (bookId: string) =>
  getDb().getAllSync(
    'SELECT idx, section_idx, para_idx, word_start, word_count, text FROM paragraphs WHERE book_id = ? ORDER BY idx',
    bookId,
  );

async function importBook(title: string) {
  const writer = BookWriter.create({ title, author: 'An Author' });
  writer.append([
    { text: 'Front matter.' },
    { text: 'The first chapter begins here. It goes on.', section: { title: 'Chapter One' } },
    { text: 'More of chapter one.' },
    { text: 'Article text.', section: { title: null, articleNumber: 7 } },
  ]);
  await writer.finish();
  return writer.bookId;
}

describe('backup', () => {
  let bookId = '';

  it('round-trips books, progress, highlights and settings through a wiped phone', async () => {
    ensureBuiltins();
    bookId = await importBook('Glaphyra');
    moveBook(bookId, 0);
    const before = { paragraphs: rows(bookId), sections: getSections(bookId) };
    markComplete('dei-verbum', DAY);
    applyHighlight(
      bookId,
      [{ para: 1, sectionIdx: 1, paraIdx: 0, start: 0, end: 30, text: 'The first chapter begins here.' }],
      2,
      true,
    );
    addBookmark({ bookId, para: 2, sectionIdx: 1, paraIdx: 1, charStart: 0, text: 'More of chapter one.' });
    saveLastRead(bookId, 2);
    updateSettings({ goalMinutes: 30, reminderTime: '06:30' });
    const streak = currentStreak(getSettings().restDays, DAY);
    const words = readingStats(null, 30, getSettings().restDays, DAY).totalWords;

    const archive = await buildBackup({ includeBooks: true });

    // A new phone: the imported book gone, nothing read, default settings.
    await removeBook(bookId);
    resetProgress();
    updateSettings({ goalMinutes: 15, reminderTime: '19:00' });
    expect(listBooks().map((b) => b.title)).toEqual(['Dei Verbum']);

    await restoreBackup(readBackup(archive));

    expect(listBooks().map((b) => b.title)).toEqual(['Glaphyra', 'Dei Verbum']);
    expect(rows(bookId)).toEqual(before.paragraphs);
    expect(getSections(bookId)).toEqual(before.sections);
    expect(listHighlights().map((h) => [h.bookId, h.text, h.color, h.home])).toEqual([
      [bookId, 'The first chapter begins here.', 2, true],
    ]);
    expect(listBookmarks().map((m) => m.text)).toEqual(['More of chapter one.']);
    expect(getLastRead()).toEqual({ bookId, para: 2 });
    expect(getSettings()).toMatchObject({ goalMinutes: 30, reminderTime: '06:30' });
    expect(currentStreak(getSettings().restDays, DAY)).toBe(streak);
    expect(readingStats(null, 30, getSettings().restDays, DAY).totalWords).toBe(words);
    expect(listBooks().find((b) => b.id === 'dei-verbum')!.position).toBeGreaterThan(0);
  });

  it('leaves book text out when asked, keeping books already on the phone', async () => {
    const archive = await buildBackup({ includeBooks: false });
    const { backup, files } = readBackup(archive);
    expect(backup.books.every((b) => b.textFile === null)).toBe(true);
    expect(Object.keys(files)).toEqual(['backup.json']);
    await restoreBackup({ backup, files });
    expect(bookParagraphs(bookId)).toHaveLength(4);
  });

  it('refuses files that are not backups, and backups from a newer app', async () => {
    expect(() => readBackup(new Uint8Array([1, 2, 3]))).toThrow(BackupError);
    const { backup } = readBackup(await buildBackup({ includeBooks: false }));
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { strToU8, zipSync } = require('fflate');
    const newer = zipSync({ 'backup.json': strToU8(JSON.stringify({ ...backup, version: 99 })) });
    expect(() => readBackup(newer)).toThrow('newer version');
  });

  it('resets progress but keeps books, highlights and settings', () => {
    resetProgress();
    expect(listBooks().every((b) => b.position === 0)).toBe(true);
    expect(currentStreak(getSettings().restDays, DAY)).toBe(0);
    expect(getLastRead()).toBeNull();
    expect(listHighlights()).toHaveLength(1);
    expect(getSettings().goalMinutes).toBe(30);
  });
});
