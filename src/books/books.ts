import {
  BookBuilder,
  insertStatements,
  PARAGRAPH_COLUMNS,
  SECTION_COLUMNS,
  type ParagraphRow,
} from '@/books/book-builder';
import { deiVerbum, stripFootnoteMarkers } from '@/data/dei-verbum';
import { ftsRowid, getDb } from '@/db/database';
import type { ImportedPara } from '@/import/core/types';
import type { ParaRow } from '@/reading/chunk';
import { bumpData, getState, setState } from '@/state/data';
import { splitParagraphs } from '@/text/paragraphs';

export type Book = {
  id: string;
  title: string;
  author: string | null;
  builtin: boolean;
  hasArticles: boolean;
  sectionCount: number;
  paragraphCount: number;
  wordCount: number;
  /** Saved reading position, as a word index. */
  position: number;
  addedAt: number;
};

export type Section = {
  idx: number;
  chapterTitle: string | null;
  articleNumber: number | null;
  firstPara: number;
};

export type NewSection = { chapterTitle?: string | null; articleNumber?: number | null; text: string };
export type NewBook = { id: string; title: string; author?: string | null; builtin?: boolean; sections: NewSection[] };

const BOOK_COLUMNS = `id, title, author, builtin, has_articles AS hasArticles, section_count AS sectionCount,
  paragraph_count AS paragraphCount, word_count AS wordCount, position, added_at AS addedAt`;

type BookRow = Omit<Book, 'builtin' | 'hasArticles'> & { builtin: number; hasArticles: number };

const toBook = (r: BookRow): Book => ({ ...r, builtin: !!r.builtin, hasArticles: !!r.hasArticles });

/** Creates the book row, last in the library, hidden (ready = 0) until `FINISH_BOOK_SQL` runs. */
export const INSERT_BOOK_SQL = `INSERT INTO books
  (id, num, sort_order, title, author, builtin, has_articles, section_count, paragraph_count, word_count, added_at, ready)
  VALUES (?, (SELECT COALESCE(MAX(num), 0) + 1 FROM books), (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM books),
    ?, ?, ?, 0, 0, 0, 0, ?, 0)`;
export const FINISH_BOOK_SQL = `UPDATE books
  SET has_articles = ?, section_count = ?, paragraph_count = ?, word_count = ?, ready = 1 WHERE id = ?`;

export function bookNum(bookId: string): number {
  return getDb().getFirstSync<{ num: number }>('SELECT num FROM books WHERE id = ?', bookId)!.num;
}

/** Rows for the search index: one per paragraph. */
export function ftsRows(num: number, rows: ParagraphRow[]): [number, string][] {
  return rows.map((r) => [ftsRowid(num, r[1]), r[6]]);
}

/** Writes a small book in one synchronous transaction (used for built-in books). */
export function insertBook(book: NewBook) {
  const db = getDb();
  db.withTransactionSync(() => {
    db.runSync(INSERT_BOOK_SQL, book.id, book.title, book.author ?? null, book.builtin ? 1 : 0, Date.now());
    const num = bookNum(book.id);
    const builder = new BookBuilder(book.id);
    const paras: ImportedPara[] = book.sections.flatMap((s) =>
      splitParagraphs(s.text).map((text, i) =>
        i === 0
          ? { text, section: { title: s.chapterTitle ?? null, articleNumber: s.articleNumber ?? null } }
          : { text },
      ),
    );
    const rows = builder.add(paras);
    const statements = [
      ...insertStatements('sections', SECTION_COLUMNS, rows.sections),
      ...insertStatements('paragraphs', PARAGRAPH_COLUMNS, rows.paragraphs),
      ...insertStatements('paragraphs_fts', ['rowid', 'text'], ftsRows(num, rows.paragraphs)),
    ];
    for (const st of statements) db.runSync(st.sql, st.params);
    db.runSync(
      FINISH_BOOK_SQL,
      builder.hasArticles ? 1 : 0,
      builder.sections,
      builder.paragraphs,
      builder.words,
      book.id,
    );
  });
  bumpData();
}

/**
 * Deletes a book with its text and search rows, off the JS thread (a large
 * book has tens of thousands of rows). Reading history is kept.
 */
export async function removeBook(bookId: string) {
  const db = getDb();
  const row = db.getFirstSync<{ num: number }>('SELECT num FROM books WHERE id = ?', bookId);
  if (!row) return;
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync('UPDATE books SET ready = 0 WHERE id = ?', bookId);
    await txn.runAsync(
      'DELETE FROM paragraphs_fts WHERE rowid >= ? AND rowid < ?',
      ftsRowid(row.num, 0),
      ftsRowid(row.num + 1, 0),
    );
    await txn.runAsync('DELETE FROM books WHERE id = ?', bookId);
  });
  bumpData();
}

/** Clears out imports that were interrupted before finishing. */
export async function removeUnfinishedImports() {
  const unfinished = getDb().getAllSync<{ id: string }>('SELECT id FROM books WHERE ready = 0');
  for (const b of unfinished) await removeBook(b.id);
}

/** Adds the built-in books on first run. */
export function ensureBuiltins() {
  if (getBook(deiVerbum.id)) return;
  insertBook({
    ...deiVerbum,
    builtin: true,
    sections: deiVerbum.sections.map((s) => ({ ...s, text: stripFootnoteMarkers(s.text) })),
  });
}

/** Books in the order the user arranged them, which the Library and Today's chips share. */
export function listBooks(): Book[] {
  return getDb()
    .getAllSync<BookRow>(`SELECT ${BOOK_COLUMNS} FROM books WHERE ready = 1 ORDER BY sort_order, num`)
    .map(toBook);
}

/** Moves a book to position `to` in that order. */
export function moveBook(bookId: string, to: number) {
  const ids = listBooks().map((b) => b.id);
  const from = ids.indexOf(bookId);
  if (from < 0 || to === from) return;
  ids.splice(from, 1);
  ids.splice(Math.max(0, Math.min(to, ids.length)), 0, bookId);
  const db = getDb();
  db.withTransactionSync(() => {
    ids.forEach((id, i) => db.runSync('UPDATE books SET sort_order = ? WHERE id = ?', i + 1, id));
  });
  bumpData();
}

export function getBook(id: string): Book | null {
  const row = getDb().getFirstSync<BookRow>(`SELECT ${BOOK_COLUMNS} FROM books WHERE id = ? AND ready = 1`, id);
  return row ? toBook(row) : null;
}

export function getSections(bookId: string): Section[] {
  return getDb().getAllSync<Section>(
    `SELECT idx, chapter_title AS chapterTitle, article_number AS articleNumber, first_para AS firstPara
     FROM sections WHERE book_id = ? ORDER BY idx`,
    bookId,
  );
}

/** Paragraphs overlapping words [fromWord, toWord). */
export function paragraphsForWords(bookId: string, fromWord: number, toWord: number): ParaRow[] {
  const db = getDb();
  const first = db.getFirstSync<{ idx: number }>(
    'SELECT idx FROM paragraphs WHERE book_id = ? AND word_start <= ? ORDER BY word_start DESC LIMIT 1',
    bookId,
    fromWord,
  );
  return db.getAllSync<ParaRow>(
    `SELECT idx, section_idx AS sectionIdx, para_idx AS paraIdx, word_start AS wordStart, word_count AS wordCount, text
     FROM paragraphs WHERE book_id = ? AND idx >= ? AND word_start < ? ORDER BY idx`,
    bookId,
    first?.idx ?? 0,
    Math.max(toWord, fromWord + 1),
  );
}

export function setPosition(bookId: string, position: number) {
  getDb().runSync('UPDATE books SET position = ? WHERE id = ?', position, bookId);
}

export function getCurrentBookId(): string | null {
  const id = getState<string | null>('currentBookId', null);
  if (id && getBook(id)) return id;
  return listBooks()[0]?.id ?? null;
}

export function setCurrentBook(id: string) {
  setState('currentBookId', id);
  bumpData();
}
