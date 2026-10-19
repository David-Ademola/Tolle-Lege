import { FTS_BOOK_SPAN, getDb } from '@/db/database';

export const MIN_QUERY = 3;
const MAX_RESULTS = 60;
const SNIPPET_CHARS = 130;

export type SearchHit = {
  bookId: string;
  bookTitle: string;
  /** Paragraph index within the book. */
  idx: number;
  sectionIdx: number;
  paraIdx: number;
  before: string;
  match: string;
  after: string;
};

/** About 130 characters around the first match, cut at word boundaries. */
export function snippet(text: string, query: string): Pick<SearchHit, 'before' | 'match' | 'after'> {
  const at = text.toLowerCase().indexOf(query.toLowerCase());
  if (at < 0) {
    const cut = text.length > SNIPPET_CHARS;
    return { before: '', match: '', after: text.slice(0, SNIPPET_CHARS) + (cut ? '…' : '') };
  }
  const len = query.length;
  let end = Math.min(text.length, Math.max(0, at - Math.floor((SNIPPET_CHARS - len) / 2)) + SNIPPET_CHARS);
  let start = Math.max(0, end - SNIPPET_CHARS);
  if (start > 0) start = Math.min(at, text.indexOf(' ', start) + 1 || start);
  if (end < text.length) end = Math.max(at + len, text.lastIndexOf(' ', end));
  return {
    before: (start > 0 ? '…' : '') + text.slice(start, at),
    match: text.slice(at, at + len),
    after: text.slice(at + len, end) + (end < text.length ? '…' : ''),
  };
}

/** Case-insensitive substring search across every book (trigram full-text index). */
export async function searchBooks(query: string): Promise<SearchHit[]> {
  const q = query.trim();
  if (q.length < MIN_QUERY) return [];
  const phrase = `"${q.replace(/"/g, '""')}"`;
  const rows = await getDb().getAllAsync<Omit<SearchHit, 'before' | 'match' | 'after'> & { text: string }>(
    `SELECT b.id AS bookId, b.title AS bookTitle, p.idx, p.section_idx AS sectionIdx, p.para_idx AS paraIdx, p.text
     FROM (SELECT rowid AS r FROM paragraphs_fts WHERE paragraphs_fts MATCH ? ORDER BY rowid LIMIT ${MAX_RESULTS}) f
     JOIN books b ON b.num = f.r / ${FTS_BOOK_SPAN} AND b.ready = 1
     JOIN paragraphs p ON p.book_id = b.id AND p.idx = f.r % ${FTS_BOOK_SPAN}
     ORDER BY f.r`,
    phrase,
  );
  return rows.map(({ text, ...hit }) => ({ ...hit, ...snippet(text, q) }));
}
