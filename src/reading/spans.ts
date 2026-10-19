/** A place in a book: paragraph index and character offset within it. */
export type Pos = { para: number; char: number };
/** A run of text from `start` up to, not including, `end`. */
export type Span = { start: Pos; end: Pos };
export type ParaLength = (para: number) => number;

export const comparePos = (a: Pos, b: Pos) => a.para - b.para || a.char - b.char;

/** The end of a paragraph is the same place as the start of the next. */
function forward(p: Pos, len: ParaLength): Pos {
  return p.char >= len(p.para) ? { para: p.para + 1, char: 0 } : p;
}

/** Undoes `forward` for an end position, so stored spans never point past their last paragraph. */
function backward(end: Pos, start: Pos, len: ParaLength): Pos {
  return end.char === 0 && end.para > start.para ? { para: end.para - 1, char: len(end.para - 1) } : end;
}

export function spansOverlap(a: Span, b: Span): boolean {
  return comparePos(a.start, b.end) < 0 && comparePos(b.start, a.end) < 0;
}

/**
 * Merges spans that overlap or touch, including across a paragraph break
 * (the end of one paragraph touches the start of the next).
 */
export function mergeSpans(spans: Span[], len: ParaLength): Span[] {
  const sorted = spans
    .map((s) => ({ start: forward(s.start, len), end: forward(s.end, len) }))
    .sort((a, b) => comparePos(a.start, b.start));
  const out: Span[] = [];
  for (const s of sorted) {
    const last = out[out.length - 1];
    if (last && comparePos(s.start, last.end) <= 0) {
      if (comparePos(s.end, last.end) > 0) last.end = s.end;
    } else {
      out.push({ ...s });
    }
  }
  return out.map((s) => ({ start: s.start, end: backward(s.end, s.start, len) }));
}

/** The part of a span inside one paragraph, as character offsets, or null. */
export function spanInPara(span: Span, para: number, paraLen: number): { start: number; end: number } | null {
  if (para < span.start.para || para > span.end.para) return null;
  const start = para === span.start.para ? span.start.char : 0;
  const end = para === span.end.para ? span.end.char : paraLen;
  return start < end ? { start, end } : null;
}
