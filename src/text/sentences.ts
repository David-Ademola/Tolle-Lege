/** Abbreviations after which a period does not end a sentence. */
const ABBREVIATIONS = new Set(['St', 'Dr', 'Mr', 'Mrs', 'Fr', 'cf', 'Cf', 'vs', 'No', 'Bk', 'ch', 'Ch', 'p', 'pp']);

/** Terminal punctuation, then optional closing quotes/brackets, then whitespace or end. */
const END = /[.!?]["'”’)\]]*(?=\s|$)/g;

export type Range = { start: number; end: number };

/**
 * Splits a paragraph into sentence ranges that tile the whole text: each
 * range runs from a sentence's first character up to the next sentence's
 * first character, so trailing spaces belong to the sentence before.
 *
 * Besides the abbreviation list, a period followed by a lowercase letter or a
 * digit does not end a sentence. That keeps citations like "(see Eph. 1:9)"
 * and "1 Tim. 1:17" in one piece.
 */
export function sentenceRanges(text: string): Range[] {
  const ranges: Range[] = [];
  let start = 0;
  END.lastIndex = 0;
  for (let m = END.exec(text); m; m = END.exec(text)) {
    const punct = m.index;
    const after = punct + m[0].length;
    if (text[punct] === '.') {
      const word = /([A-Za-z]+)$/.exec(text.slice(Math.max(0, punct - 8), punct))?.[1];
      if (word && ABBREVIATIONS.has(word)) continue;
    }
    const next = /\S/.exec(text.slice(after));
    if (!next) break;
    if (/[a-z0-9]/.test(next[0])) continue;
    const nextStart = after + next.index;
    ranges.push({ start, end: nextStart });
    start = nextStart;
  }
  if (start < text.length) ranges.push({ start, end: text.length });
  return ranges;
}

/** Index of the range containing `char`. */
export function rangeAt(ranges: Range[], char: number): number {
  let lo = 0;
  let hi = ranges.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ranges[mid].start <= char) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}
