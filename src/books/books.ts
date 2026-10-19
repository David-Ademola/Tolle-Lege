import { getDb } from '@/db/database';
import { deiVerbum, stripFootnoteMarkers } from '@/data/dei-verbum';
import type { ParaRow } from '@/reading/chunk';
import { bumpData, getState, setState } from '@/state/data';
import { splitParagraphs } from '@/text/paragraphs';
import { countWords } from '@/text/words';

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

export function insertBook(book: NewBook) {
  const db = getDb();
  db.withTransactionSync(() => {
    // The book row goes first: sections and paragraphs reference it. Its
    // counts are filled in once the paragraphs have been written.
    db.runSync(
      `INSERT INTO books (id, title, author, builtin, has_articles, section_count, paragraph_count, word_count, added_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?)`,
      book.id,
      book.title,
      book.author ?? null,
      book.builtin ? 1 : 0,
      book.sections.some((s) => s.articleNumber != null) ? 1 : 0,
      book.sections.length,
      Date.now(),
    );
    let paraIdx = 0;
    let words = 0;
    const insertSection = db.prepareSync(
      'INSERT INTO sections (book_id, idx, chapter_title, article_number, first_para) VALUES (?, ?, ?, ?, ?)',
    );
    const insertPara = db.prepareSync(
      `INSERT INTO paragraphs (book_id, idx, section_idx, para_idx, word_start, word_count, text)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    try {
      book.sections.forEach((s, sectionIdx) => {
        insertSection.executeSync(book.id, sectionIdx, s.chapterTitle ?? null, s.articleNumber ?? null, paraIdx);
        splitParagraphs(s.text).forEach((text, i) => {
          const n = countWords(text);
          insertPara.executeSync(book.id, paraIdx++, sectionIdx, i, words, n, text);
          words += n;
        });
      });
    } finally {
      insertSection.finalizeSync();
      insertPara.finalizeSync();
    }
    db.runSync('UPDATE books SET paragraph_count = ?, word_count = ? WHERE id = ?', paraIdx, words, book.id);
  });
  bumpData();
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

export function listBooks(): Book[] {
  return getDb()
    .getAllSync<BookRow>(`SELECT ${BOOK_COLUMNS} FROM books ORDER BY builtin DESC, added_at`)
    .map(toBook);
}

export function getBook(id: string): Book | null {
  const row = getDb().getFirstSync<BookRow>(`SELECT ${BOOK_COLUMNS} FROM books WHERE id = ?`, id);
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
