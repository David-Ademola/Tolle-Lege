import { describe, expect, it } from '@jest/globals';

import { deiVerbum, stripFootnoteMarkers } from '@/data/dei-verbum';
import { chunkEnd, segmentsFor, type ParaRow } from '@/reading/chunk';
import { GOAL_CHOICES } from '@/state/settings';
import { splitParagraphs } from '@/text/paragraphs';
import { countWords, WORDS_PER_MINUTE } from '@/text/words';

function seed(): { paras: ParaRow[]; words: number } {
  const paras: ParaRow[] = [];
  let words = 0;
  deiVerbum.sections.forEach((s, sectionIdx) => {
    splitParagraphs(stripFootnoteMarkers(s.text)).forEach((text, paraIdx) => {
      const n = countWords(text);
      paras.push({ idx: paras.length, sectionIdx, paraIdx, wordStart: words, wordCount: n, text });
      words += n;
    });
  });
  return { paras, words };
}

describe('Dei Verbum seed', () => {
  const { paras, words } = seed();

  it('has 26 articles and no footnote markers', () => {
    expect(deiVerbum.sections.map((s) => s.articleNumber)).toEqual(Array.from({ length: 26 }, (_, i) => i + 1));
    expect(paras.some((p) => /\(\d+\)/.test(p.text))).toBe(false);
  });

  it.each(GOAL_CHOICES)('reads the whole book in sentence-aligned chunks at %i min', (minutes) => {
    const target = minutes * WORDS_PER_MINUTE;
    let start = 0;
    let read = '';
    while (start < words) {
      const end = chunkEnd(paras, start, target, words);
      expect(end).toBeGreaterThan(start);
      const segs = segmentsFor(paras, start, end);
      const first = segs[0].para.text.slice(segs[0].charStart);
      // Every chunk opens at the start of a sentence.
      expect(first).toMatch(/^["“A-Z]/);
      read += segs.map((s) => s.para.text.slice(s.charStart, s.charEnd)).join(' ') + ' ';
      start = end;
    }
    expect(countWords(read)).toBe(words);
  });
});
