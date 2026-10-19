import { describe, expect, it } from '@jest/globals';

import { mergeSpans, spanInPara, spansOverlap, type Span } from '@/reading/spans';

const lens = [20, 30, 10];
const len = (p: number) => lens[p];
const span = (sp: number, sc: number, ep: number, ec: number): Span => ({
  start: { para: sp, char: sc },
  end: { para: ep, char: ec },
});

describe('spans', () => {
  it('merges adjacent sentences in one paragraph', () => {
    expect(mergeSpans([span(0, 0, 0, 8), span(0, 8, 0, 20)], len)).toEqual([span(0, 0, 0, 20)]);
  });

  it('keeps separate sentences apart', () => {
    expect(mergeSpans([span(0, 12, 0, 20), span(0, 0, 0, 6)], len)).toEqual([span(0, 0, 0, 6), span(0, 12, 0, 20)]);
  });

  it('merges across a paragraph break and stores the end inside the last paragraph', () => {
    expect(mergeSpans([span(0, 10, 0, 20), span(1, 0, 1, 30), span(2, 0, 2, 4)], len)).toEqual([span(0, 10, 2, 4)]);
    expect(mergeSpans([span(0, 10, 0, 20), span(1, 0, 1, 30)], len)).toEqual([span(0, 10, 1, 30)]);
  });

  it('absorbs an existing highlight that overlaps the selection', () => {
    expect(mergeSpans([span(1, 5, 1, 12), span(0, 15, 1, 8)], len)).toEqual([span(0, 15, 1, 12)]);
  });

  it('detects overlap and clips to a paragraph', () => {
    expect(spansOverlap(span(0, 0, 0, 10), span(0, 10, 0, 20))).toBe(false);
    expect(spansOverlap(span(0, 0, 1, 2), span(1, 0, 1, 5))).toBe(true);
    const s = span(0, 15, 2, 4);
    expect(spanInPara(s, 0, 20)).toEqual({ start: 15, end: 20 });
    expect(spanInPara(s, 1, 30)).toEqual({ start: 0, end: 30 });
    expect(spanInPara(s, 2, 10)).toEqual({ start: 0, end: 4 });
    expect(spanInPara(s, 3, 10)).toBeNull();
  });
});
