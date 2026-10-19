import { describe, expect, it } from '@jest/globals';

import type { Bookmark } from '@/books/bookmarks';
import type { Highlight } from '@/books/highlights';
import { filterBookmarks, filterHighlights } from '@/library/filters';

const highlight = (id: number, text: string, extra: Partial<Highlight> = {}) =>
  ({ id, text, note: '', bookTitle: 'Dei Verbum', color: 0, ...extra }) as Highlight;

describe('library filters', () => {
  const highlights = [
    highlight(1, 'The obedience of faith'),
    highlight(2, 'Sacred tradition', { note: 'Typology here', color: 3 }),
    highlight(3, 'Discretion', { bookTitle: 'The Dialogue' }),
  ];
  const labels = ['Oxblood', 'Gilt', 'Forest', 'Prayer'];

  it('matches highlight text, note, book and colour label, ignoring case', () => {
    expect(filterHighlights(highlights, '', labels)).toHaveLength(3);
    expect(filterHighlights(highlights, 'FAITH', labels).map((h) => h.id)).toEqual([1]);
    expect(filterHighlights(highlights, 'typology', labels).map((h) => h.id)).toEqual([2]);
    expect(filterHighlights(highlights, 'dialogue', labels).map((h) => h.id)).toEqual([3]);
    expect(filterHighlights(highlights, 'prayer', labels).map((h) => h.id)).toEqual([2]);
  });

  it('matches bookmark snippets and books', () => {
    const bookmarks = [
      { id: 1, text: 'God, who through the Word', bookTitle: 'Dei Verbum' },
      { id: 2, text: 'A soul rises', bookTitle: 'The Dialogue' },
    ] as Bookmark[];
    expect(filterBookmarks(bookmarks, 'word').map((b) => b.id)).toEqual([1]);
    expect(filterBookmarks(bookmarks, 'DIALOGUE').map((b) => b.id)).toEqual([2]);
  });
});
