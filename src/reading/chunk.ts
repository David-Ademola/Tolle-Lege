import { sentenceRanges, rangeAt } from '@/text/sentences';
import { charOfWord, wordsBefore } from '@/text/words';

export type ParaRow = {
  /** Paragraph index within the whole book. */
  idx: number;
  sectionIdx: number;
  /** Paragraph index within its section. */
  paraIdx: number;
  wordStart: number;
  wordCount: number;
  text: string;
};

export type Segment = { para: ParaRow; charStart: number; charEnd: number };

/** If less than this share of a day's chunk would be left over, read it today. */
const TAIL_FRACTION = 0.25;

/**
 * Where a chunk starting at `startWord` should end: the first sentence
 * boundary at or after `target` words, or the end of the book when only a
 * small tail would remain. `paras` must cover the paragraph holding word
 * `startWord + target - 1`.
 */
export function chunkEnd(paras: ParaRow[], startWord: number, target: number, bookWords: number): number {
  const goal = startWord + target;
  if (bookWords - goal < TAIL_FRACTION * target) return bookWords;
  const last = goal - 1;
  const p = paras.find((r) => r.wordStart <= last && last < r.wordStart + r.wordCount);
  if (!p) return Math.min(goal, bookWords);
  const ranges = sentenceRanges(p.text);
  const sentence = ranges[rangeAt(ranges, charOfWord(p.text, last - p.wordStart))];
  if (sentence.end >= p.text.length) return p.wordStart + p.wordCount;
  return p.wordStart + wordsBefore(p.text, sentence.end);
}

/** The paragraph slices covering words [startWord, endWord). */
export function segmentsFor(paras: ParaRow[], startWord: number, endWord: number): Segment[] {
  const out: Segment[] = [];
  for (const para of paras) {
    const paraEnd = para.wordStart + para.wordCount;
    if (paraEnd <= startWord || para.wordStart >= endWord || para.wordCount === 0) continue;
    const charStart = startWord > para.wordStart ? charOfWord(para.text, startWord - para.wordStart) : 0;
    const charEnd = endWord < paraEnd ? charOfWord(para.text, endWord - para.wordStart) : para.text.length;
    out.push({ para, charStart, charEnd });
  }
  return out;
}
