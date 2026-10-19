import { getDb } from '@/db/database';
import { bumpData } from '@/state/data';

export type Bookmark = {
  id: number;
  bookId: string;
  bookTitle: string;
  /** Paragraph index within the book. */
  para: number;
  sectionIdx: number;
  paraIdx: number;
  charStart: number;
  text: string;
  createdAt: number;
};

const SNIPPET = 160;

export function addBookmark(b: Omit<Bookmark, 'id' | 'bookTitle' | 'createdAt'>) {
  getDb().runSync(
    `INSERT INTO bookmarks (book_id, para, section_idx, para_idx, char_start, text, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    b.bookId,
    b.para,
    b.sectionIdx,
    b.paraIdx,
    b.charStart,
    b.text.slice(0, SNIPPET),
    Date.now(),
  );
  bumpData();
}

export function listBookmarks(): Bookmark[] {
  return getDb().getAllSync<Bookmark>(
    `SELECT m.id, m.book_id AS bookId, b.title AS bookTitle, m.para, m.section_idx AS sectionIdx,
       m.para_idx AS paraIdx, m.char_start AS charStart, m.text, m.created_at AS createdAt
     FROM bookmarks m JOIN books b ON b.id = m.book_id AND b.ready = 1
     ORDER BY m.created_at DESC, m.id DESC`,
  );
}

export function removeBookmark(id: number) {
  getDb().runSync('DELETE FROM bookmarks WHERE id = ?', id);
  bumpData();
}
