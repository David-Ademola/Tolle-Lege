const MAX_HEADING = 70;
const NUMBERED =
  /^(chapter|part|book|section)\s+([0-9]+|[ivxlcdm]+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i;
const SMALL_WORDS = new Set([
  'a',
  'an',
  'and',
  'as',
  'at',
  'but',
  'by',
  'for',
  'in',
  'nor',
  'of',
  'on',
  'or',
  'the',
  'to',
  'with',
]);
const ROMAN = /^m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})[.:]?$/;
const NUMERAL_BEFORE = new Set(['chapter', 'part', 'book', 'section', 'article']);

/**
 * A chapter heading: a short line starting with CHAPTER, PART, BOOK or
 * SECTION plus a numeral, or a short line in capitals.
 */
export function isHeading(line: string): boolean {
  const text = line.trim();
  if (!text || text.length >= MAX_HEADING) return false;
  if (NUMBERED.test(text)) return true;
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length < 3) return false;
  if (/\p{Ll}/u.test(text)) return false;
  // Running headers, page numbers and the like are mostly digits.
  return letters.length >= text.replace(/\s/g, '').length * 0.6;
}

/** "REVELATION ITSELF" -> "Revelation Itself"; mixed-case text is left alone. */
export function headingCase(text: string): string {
  const t = text.trim().replace(/\s+/g, ' ');
  if (/\p{Ll}/u.test(t)) return t;
  const words = t.toLowerCase().split(' ');
  return words
    .map((w, i) => {
      const numeralSlot = words.length === 1 || NUMERAL_BEFORE.has(words[i - 1]);
      if (numeralSlot && ROMAN.test(w)) return w.toUpperCase();
      if (i > 0 && SMALL_WORDS.has(w)) return w;
      return w.replace(/^(\P{L}*)(\p{L})/u, (_, pre: string, c: string) => pre + c.toUpperCase());
    })
    .join(' ');
}

/** Joins consecutive heading lines, e.g. "CHAPTER I" + "REVELATION ITSELF" -> "Chapter I: Revelation Itself". */
export function joinHeadings(lines: string[]): string {
  return lines.map(headingCase).join(': ');
}
