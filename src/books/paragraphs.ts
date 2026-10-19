import { bookNum } from '@/books/books';
import { FTS_BOOK_SPAN, getDb } from '@/db/database';
import type { ParaRow } from '@/reading/chunk';

const PAGE = 200;
const MAX_FIND_HITS = 2000;

/**
 * Paragraphs of one book, loaded on demand in pages of 200, so the reader can
 * scroll a 2,000-page book without holding all of its text in memory.
 */
export class ParagraphStore {
  private pages = new Map<number, ParaRow[]>();

  constructor(readonly bookId: string) {}

  get(idx: number): ParaRow | undefined {
    const page = Math.floor(idx / PAGE);
    let rows = this.pages.get(page);
    if (!rows) {
      rows = getDb().getAllSync<ParaRow>(
        `SELECT idx, section_idx AS sectionIdx, para_idx AS paraIdx, word_start AS wordStart, word_count AS wordCount, text
         FROM paragraphs WHERE book_id = ? AND idx >= ? AND idx < ? ORDER BY idx`,
        this.bookId,
        page * PAGE,
        (page + 1) * PAGE,
      );
      this.pages.set(page, rows);
    }
    return rows[idx - page * PAGE];
  }
}

/** Index of the paragraph that holds word `word`. */
export function paragraphAtWord(bookId: string, word: number): number {
  return (
    getDb().getFirstSync<{ idx: number }>(
      'SELECT idx FROM paragraphs WHERE book_id = ? AND word_start <= ? ORDER BY word_start DESC LIMIT 1',
      bookId,
      word,
    )?.idx ?? 0
  );
}

/** Paragraph indexes in one book containing `query` (case-insensitive, 3+ characters). */
export async function findInBook(bookId: string, query: string): Promise<number[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  const base = bookNum(bookId) * FTS_BOOK_SPAN;
  const rows = await getDb().getAllAsync<{ idx: number }>(
    `SELECT rowid - ? AS idx FROM paragraphs_fts
     WHERE paragraphs_fts MATCH ? AND rowid >= ? AND rowid < ? ORDER BY rowid LIMIT ${MAX_FIND_HITS}`,
    base,
    `"${q.replace(/"/g, '""')}"`,
    base,
    base + FTS_BOOK_SPAN,
  );
  return rows.map((r) => r.idx);
}

/** Character ranges of every case-insensitive occurrence of `query` in `text`. */
export function occurrences(text: string, query: string): { start: number; end: number }[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const lower = text.toLowerCase();
  const out: { start: number; end: number }[] = [];
  for (let i = lower.indexOf(q); i >= 0; i = lower.indexOf(q, i + q.length)) out.push({ start: i, end: i + q.length });
  return out;
}
