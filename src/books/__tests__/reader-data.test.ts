import { describe, expect, it, jest } from '@jest/globals';

import { addBookmark, listBookmarks } from '@/books/bookmarks';
import { BookWriter } from '@/books/book-writer';
import { ensureBuiltins, getBook, removeBook } from '@/books/books';
import { findInBook, occurrences, ParagraphStore, paragraphAtWord } from '@/books/paragraphs';
import { getLastRead, lastReadIn, saveLastRead } from '@/reading/positions';

// jest.mock is hoisted above the imports, so the factory loads the helper lazily.
jest.mock('expo-sqlite', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  openDatabaseSync: () => require('@/test-utils/node-sqlite').openNodeDatabase(),
}));

async function importBook(paragraphs: string[]) {
  const writer = BookWriter.create({ title: 'Test', author: null });
  writer.append(paragraphs.map((text, i) => (i === 0 ? { text, section: { title: 'One' } } : { text })));
  await writer.finish();
  return writer.bookId;
}

describe('reader data', () => {
  it('loads paragraphs in pages and maps words to paragraphs', async () => {
    ensureBuiltins();
    const id = await importBook(Array.from({ length: 450 }, (_, i) => `Paragraph number ${i} here.`));
    const store = new ParagraphStore(id);
    expect(store.get(0)?.text).toBe('Paragraph number 0 here.');
    expect(store.get(201)?.text).toBe('Paragraph number 201 here.');
    expect(store.get(449)?.wordStart).toBe(449 * 4);
    expect(store.get(450)).toBeUndefined();
    expect(paragraphAtWord(id, 0)).toBe(0);
    expect(paragraphAtWord(id, 7)).toBe(1);
    expect(paragraphAtWord(id, 10_000)).toBe(449);
  });

  it('finds matches only within the given book', async () => {
    const a = await importBook(['The bread of life.', 'Nothing here.', 'Living BREAD again.']);
    await importBook(['Bread in another book.']);
    expect(await findInBook(a, 'bread')).toEqual([0, 2]);
    expect(await findInBook(a, 'br')).toEqual([]);
    expect(await findInBook('dei-verbum', 'bread of life')).toHaveLength(1);
    expect(occurrences('Bread and bread', 'BREAD')).toEqual([
      { start: 0, end: 5 },
      { start: 10, end: 15 },
    ]);
  });

  it('lists bookmarks newest first and drops them with their book', async () => {
    const id = await importBook(['A sentence to keep.']);
    addBookmark({
      bookId: 'dei-verbum',
      para: 3,
      sectionIdx: 2,
      paraIdx: 0,
      charStart: 0,
      text: 'God, who through the Word…',
    });
    addBookmark({ bookId: id, para: 0, sectionIdx: 0, paraIdx: 0, charStart: 2, text: 'sentence to keep.' });
    expect(listBookmarks().map((b) => b.bookId)).toEqual([id, 'dei-verbum']);
    await removeBook(id);
    expect(listBookmarks().map((b) => b.bookId)).toEqual(['dei-verbum']);
    expect(getBook(id)).toBeNull();
  });

  it('remembers the last place read, overall and per book', () => {
    expect(getLastRead()).toBeNull();
    saveLastRead('dei-verbum', 12);
    expect(getLastRead()).toEqual({ bookId: 'dei-verbum', para: 12 });
    expect(lastReadIn('dei-verbum')).toBe(12);
    expect(lastReadIn('other')).toBeNull();
  });
});
