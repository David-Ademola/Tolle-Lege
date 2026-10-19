import { describe, expect, it, jest } from '@jest/globals';

import { BookWriter } from '@/books/book-writer';
import { removeBook } from '@/books/books';
import {
  applyHighlight,
  highlightsForBook,
  homeHighlights,
  listHighlights,
  removeHighlights,
  setHighlightNote,
  type SelectedSentence,
} from '@/books/highlights';
import { sentenceRanges } from '@/text/sentences';

// jest.mock is hoisted above the imports, so the factory loads the helper lazily.
jest.mock('expo-sqlite', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  openDatabaseSync: () => require('@/test-utils/node-sqlite').openNodeDatabase(),
}));

const PARAS = ['One is first. Two is second. Three is third.', 'Four opens a paragraph. Five ends it.'];

/** The nth sentence of a paragraph, as the reader would select it. */
function sentence(para: number, n: number): SelectedSentence {
  const r = sentenceRanges(PARAS[para])[n];
  return { para, sectionIdx: 0, paraIdx: para, start: r.start, end: r.end, text: PARAS[para].slice(r.start, r.end) };
}

describe('highlights', () => {
  let bookId = '';

  it('merges selected neighbouring sentences, across paragraphs', async () => {
    const writer = BookWriter.create({ title: 'H', author: null });
    writer.append(PARAS.map((text, i) => (i === 0 ? { text, section: { title: null } } : { text })));
    await writer.finish();
    bookId = writer.bookId;

    applyHighlight(bookId, [sentence(0, 2), sentence(1, 0), sentence(0, 0)], 1, false);
    const hs = highlightsForBook(bookId);
    expect(hs.map((h) => [h.startPara, h.startChar, h.endPara, h.endChar, h.text])).toEqual([
      [0, 0, 0, 14, 'One is first.'],
      [0, 29, 1, 24, 'Three is third. Four opens a paragraph.'],
    ]);
  });

  it('recolours an overlapped highlight, keeping its note and home flag', () => {
    const [, cross] = highlightsForBook(bookId);
    setHighlightNote(cross.id, 'Typology');
    applyHighlight(bookId, [sentence(1, 0)], 4, false);
    const after = highlightsForBook(bookId).find((h) => h.startPara === 0 && h.startChar === 29)!;
    expect(after).toMatchObject({ color: 4, note: 'Typology', endPara: 1, endChar: 24 });
    expect(highlightsForBook(bookId)).toHaveLength(2);
  });

  it('flags highlights for home and removes them', () => {
    applyHighlight(bookId, [sentence(1, 1)], 2, true);
    expect(homeHighlights().map((h) => h.text)).toEqual(['Five ends it.']);
    removeHighlights(homeHighlights().map((h) => h.id));
    expect(homeHighlights()).toEqual([]);
    expect(listHighlights()).toHaveLength(2);
  });

  it('drops highlights with their book', async () => {
    await removeBook(bookId);
    expect(listHighlights()).toEqual([]);
  });
});
