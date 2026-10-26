import { BookBuilder, insertStatements, PARAGRAPH_COLUMNS, SECTION_COLUMNS } from '@/books/book-builder';
import { bookNum, FINISH_BOOK_SQL, ftsRows, INSERT_BOOK_SQL, removeBook } from '@/books/books';
import { getDb } from '@/db/database';
import type { ImportedPara } from '@/import/core/types';
import { bumpData } from '@/state/data';

/**
 * Writes an imported book as its paragraphs arrive. Each batch is written in
 * its own exclusive transaction off the JS thread, so a 2,000-page book never
 * blocks the UI. The book stays hidden until `finish()`.
 */
export class BookWriter {
  private builder: BookBuilder;
  private queue: Promise<void> = Promise.resolve();
  private failure: unknown = null;

  private constructor(
    readonly bookId: string,
    private readonly num: number,
  ) {
    this.builder = new BookBuilder(bookId);
  }

  /** A new, hidden book. A restored backup passes the book's original id and date. */
  static create(meta: { title: string; author: string | null }, restore?: { id: string; addedAt: number }): BookWriter {
    const id = restore?.id ?? `book-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    getDb().runSync(INSERT_BOOK_SQL, id, meta.title, meta.author, 0, restore?.addedAt ?? Date.now());
    return new BookWriter(id, bookNum(id));
  }

  /** Renames the book, e.g. once the file's metadata title is known. */
  setMeta(meta: { title: string; author: string | null }) {
    getDb().runSync('UPDATE books SET title = ?, author = ? WHERE id = ?', meta.title, meta.author, this.bookId);
  }

  append(paras: ImportedPara[]) {
    const rows = this.builder.add(paras);
    const statements = [
      ...insertStatements('sections', SECTION_COLUMNS, rows.sections),
      ...insertStatements('paragraphs', PARAGRAPH_COLUMNS, rows.paragraphs),
      ...insertStatements('paragraphs_fts', ['rowid', 'text'], ftsRows(this.num, rows.paragraphs)),
    ];
    this.queue = this.queue.then(async () => {
      if (this.failure) return;
      try {
        await getDb().withExclusiveTransactionAsync(async (txn) => {
          for (const st of statements) await txn.runAsync(st.sql, st.params);
        });
      } catch (e) {
        this.failure = e;
      }
    });
  }

  get paragraphCount() {
    return this.builder.paragraphs;
  }

  /** Waits for pending writes, then makes the book visible. */
  async finish(): Promise<void> {
    await this.queue;
    if (this.failure) throw this.failure;
    const b = this.builder;
    await getDb().runAsync(FINISH_BOOK_SQL, b.hasArticles ? 1 : 0, b.sections, b.paragraphs, b.words, this.bookId);
    bumpData();
  }

  /** Discards everything written so far. */
  async abort(): Promise<void> {
    this.failure = this.failure ?? new Error('aborted');
    await this.queue;
    await removeBook(this.bookId);
  }
}
