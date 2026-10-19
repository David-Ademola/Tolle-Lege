import type { Bookmark } from '@/books/bookmarks';
import type { Highlight } from '@/books/highlights';

const has = (haystack: string | null | undefined, needle: string) => !!haystack?.toLowerCase().includes(needle);

/** Highlights whose text, note, book title or colour label contain the query. */
export function filterHighlights(highlights: Highlight[], query: string, labels: string[]): Highlight[] {
  const q = query.trim().toLowerCase();
  if (!q) return highlights;
  return highlights.filter((h) => has(h.text, q) || has(h.note, q) || has(h.bookTitle, q) || has(labels[h.color], q));
}

/** Bookmarks whose snippet or book title contain the query. */
export function filterBookmarks(bookmarks: Bookmark[], query: string): Bookmark[] {
  const q = query.trim().toLowerCase();
  if (!q) return bookmarks;
  return bookmarks.filter((b) => has(b.text, q) || has(b.bookTitle, q));
}
