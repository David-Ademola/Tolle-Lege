import { describe, expect, it } from '@jest/globals';

import { chunkEnd, segmentsFor, type ParaRow } from '@/reading/chunk';
import { projectedFinish, wordsPerDay } from '@/reading/stats';
import { afterCompletion, displayedStreak } from '@/reading/streak';
import { countWords } from '@/text/words';

// 2026-10-18 is a Sunday.
const SUN_REST = [true, false, false, false, false, false, false];
const NO_REST = [false, false, false, false, false, false, false];

describe('streak', () => {
  it('starts at 1 and increments on consecutive days', () => {
    let s = afterCompletion({ count: 0, date: null }, '2026-10-13', NO_REST);
    expect(s).toEqual({ count: 1, date: '2026-10-13' });
    s = afterCompletion(s, '2026-10-14', NO_REST);
    expect(s.count).toBe(2);
  });

  it('does not increment twice in one day', () => {
    const s = { count: 3, date: '2026-10-14' };
    expect(afterCompletion(s, '2026-10-14', NO_REST)).toBe(s);
  });

  it('skips rest days when chaining', () => {
    // Saturday, then Monday with Sunday as a rest day.
    const s = afterCompletion({ count: 5, date: '2026-10-17' }, '2026-10-19', SUN_REST);
    expect(s.count).toBe(6);
  });

  it('resets after a missed active day', () => {
    const s = afterCompletion({ count: 5, date: '2026-10-15' }, '2026-10-17', NO_REST);
    expect(s.count).toBe(1);
  });

  it('chains from a completion made on a rest day', () => {
    const s = afterCompletion({ count: 2, date: '2026-10-18' }, '2026-10-19', SUN_REST);
    expect(s.count).toBe(3);
  });

  it('shows 0 once an active day has been missed', () => {
    const s = { count: 4, date: '2026-10-14' };
    expect(displayedStreak(s, '2026-10-15', NO_REST)).toBe(4);
    expect(displayedStreak(s, '2026-10-16', NO_REST)).toBe(0);
  });
});

function book(paragraphs: string[]): { paras: ParaRow[]; words: number } {
  let wordStart = 0;
  const paras = paragraphs.map((text, idx) => {
    const row = { idx, sectionIdx: 0, paraIdx: idx, wordStart, wordCount: countWords(text), text };
    wordStart += row.wordCount;
    return row;
  });
  return { paras, words: wordStart };
}

describe('chunking', () => {
  // 3 paragraphs of 3 sentences x 4 words = 12 words each, 36 in total.
  const p = 'Aa bb cc dd. Ee ff gg hh. Ii jj kk ll.';
  const { paras, words } = book([p, p, p]);

  it('ends at the first sentence boundary after the target', () => {
    // 6 words lands mid second sentence of paragraph 1 -> end after it (8 words).
    expect(chunkEnd(paras, 0, 6, words)).toBe(8);
  });

  it('ends at a paragraph end when the last sentence is reached', () => {
    expect(chunkEnd(paras, 0, 10, words)).toBe(12);
  });

  it('takes the rest of the book when only a small tail would remain', () => {
    expect(chunkEnd(paras, 0, 32, words)).toBe(36);
  });

  it('slices paragraphs at word boundaries', () => {
    const segs = segmentsFor(paras, 8, 16);
    expect(segs.map((s) => s.para.text.slice(s.charStart, s.charEnd).trim())).toEqual(['Ii jj kk ll.', 'Aa bb cc dd.']);
  });
});

describe('stats', () => {
  it('falls back to goal minutes x 200 with no history', () => {
    expect(wordsPerDay([], 15)).toBe(3000);
  });

  it('averages the last 14 active days', () => {
    const days = Array.from({ length: 20 }, (_, i) => ({
      day: `2026-09-${String(i + 1).padStart(2, '0')}`,
      words: i < 6 ? 0 : 1000,
    }));
    days.push({ day: '2026-09-30', words: 2400 });
    // 14 most recent active days: 2400 + 13 x 1000.
    expect(wordsPerDay(days, 15)).toBeCloseTo((2400 + 13000) / 14);
  });

  it('projects a finish date skipping rest days', () => {
    // 3 reading days needed from Saturday with Sunday off: Sat, Mon, Tue.
    expect(projectedFinish(3000, 1000, '2026-10-17', SUN_REST)).toBe('2026-10-20');
  });
});
