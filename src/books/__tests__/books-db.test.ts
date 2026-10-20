import { describe, expect, it, jest } from '@jest/globals';

import { BookWriter } from '@/books/book-writer';
import { ensureBuiltins, getSections, listBooks, moveBook, removeBook, removeUnfinishedImports } from '@/books/books';
import { searchBooks, snippet } from '@/books/search';
import { getDb } from '@/db/database';

// jest.mock is hoisted above the imports, so the factory loads the helper lazily.
jest.mock('expo-sqlite', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  openDatabaseSync: () => require('@/test-utils/node-sqlite').openNodeDatabase(),
}));

const count = (sql: string) => getDb().getFirstSync<{ n: number }>(sql)!.n;

describe('import writer, search and removal', () => {
  it('indexes the built-in book for search', async () => {
    ensureBuiltins();
    const hits = await searchBooks('IGNORANCE OF THE SCRIPTURES');
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ bookId: 'dei-verbum', match: 'ignorance of the Scriptures' });
    expect(await searchBooks('ig')).toEqual([]);
  });

  it('writes an import in batches, hidden until finished', async () => {
    const writer = BookWriter.create({ title: 'upload.pdf', author: null });
    writer.append([
      { text: 'Front matter.' },
      { text: 'Discretion is the child of self-knowledge.', section: { title: 'Of Discretion' } },
    ]);
    writer.append([{ text: 'Second paragraph of the chapter.' }]);
    expect(listBooks().map((b) => b.id)).not.toContain(writer.bookId);
    writer.setMeta({ title: 'The Dialogue', author: 'Catherine of Siena' });
    await writer.finish();

    const book = listBooks().find((b) => b.id === writer.bookId)!;
    expect(book).toMatchObject({ title: 'The Dialogue', sectionCount: 2, paragraphCount: 3, wordCount: 13 });
    expect(getSections(book.id).map((s) => [s.chapterTitle, s.firstPara])).toEqual([
      [null, 0],
      ['Of Discretion', 1],
    ]);
    expect((await searchBooks('self-knowledge'))[0]).toMatchObject({
      bookId: book.id,
      idx: 1,
      sectionIdx: 1,
      paraIdx: 0,
    });
  });

  it('removes a book with its search rows', async () => {
    const id = listBooks().find((b) => !b.builtin)!.id;
    await removeBook(id);
    expect(listBooks().map((b) => b.id)).toEqual(['dei-verbum']);
    expect(await searchBooks('self-knowledge')).toEqual([]);
    expect(count(`SELECT COUNT(*) AS n FROM paragraphs WHERE book_id = '${id}'`)).toBe(0);
  });

  it('cleans up imports interrupted before finishing', async () => {
    const writer = BookWriter.create({ title: 'half.pdf', author: null });
    writer.append([{ text: 'Never finished.' }]);
    await new Promise((r) => setTimeout(r, 0));
    await removeUnfinishedImports();
    expect(count('SELECT COUNT(*) AS n FROM books')).toBe(1);
    expect(await searchBooks('never finished')).toEqual([]);
  });
});

describe('snippet', () => {
  it('centres about 130 characters on the match', () => {
    const text = `${'word '.repeat(60)}the obedience of faith ${'more '.repeat(60)}`;
    const s = snippet(text, 'OBEDIENCE');
    expect(s.match).toBe('obedience');
    expect(s.before.startsWith('…')).toBe(true);
    expect(s.after.endsWith('…')).toBe(true);
    expect((s.before + s.match + s.after).length).toBeLessThanOrEqual(134);
  });
});

describe('library order', () => {
  const titles = () => listBooks().map((b) => b.title);
  const add = async (title: string) => {
    const writer = BookWriter.create({ title, author: null });
    writer.append([{ text: `${title} text.` }]);
    await writer.finish();
    return writer.bookId;
  };

  it('lists new books last, and keeps the order the user arranges', async () => {
    ensureBuiltins();
    const a = await add('Alpha');
    await add('Beta');
    expect(titles()).toEqual(['Dei Verbum', 'Alpha', 'Beta']);

    moveBook(a, 2);
    expect(titles()).toEqual(['Dei Verbum', 'Beta', 'Alpha']);
    moveBook('dei-verbum', 1);
    expect(titles()).toEqual(['Beta', 'Dei Verbum', 'Alpha']);

    // A later import still goes to the end; removing one closes the gap.
    await add('Gamma');
    expect(titles()).toEqual(['Beta', 'Dei Verbum', 'Alpha', 'Gamma']);
    await removeBook(a);
    moveBook('dei-verbum', 0);
    expect(titles()).toEqual(['Dei Verbum', 'Beta', 'Gamma']);
  });
});
