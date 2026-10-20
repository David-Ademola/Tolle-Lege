import { BOOK_PATTERN, douayRheimsBook } from '@/scripture/book-names';

export type VerseRef = { chapter: number; verse: number };

/**
 * One tappable piece of a Scripture citation: text[start, end) cites `book`
 * (a Douay-Rheims book name) from `from` to `to`, inclusive. Chapters and
 * verses are as cited, so Psalms still use modern numbering.
 */
export type ScriptureRef = { start: number; end: number; book: string; from: VerseRef; to: VerseRef };

/**
 * Between chapter and verse: a colon ("John 14:9"), or a period with digits
 * straight after it ("Jn 5.39"), so a sentence ending "Mark 5. Then" is not
 * taken for one.
 */
const SEP = String.raw`(?:\s?:\s?|\.(?=\d))`;

/** An optional "-14", "–14" or cross-chapter "-2:3" after chapter:verse. Groups: end verse or chapter, end verse. */
const RANGE = String.raw`(?:\s?[-–]\s?(\d{1,3})(?:${SEP}(\d{1,3}))?)?`;

/** "Rom. 16:26", "1 Cor 10:12-14", "Prv 2.4-5". Groups: book (3), chapter, verse, range (2). */
const MAIN = new RegExp(String.raw`(?<![\p{L}\p{N}])${BOOK_PATTERN}\.?\s?(\d{1,3})${SEP}(\d{1,3})${RANGE}(?!\d)`, 'gu');

/** "; 95:1-3": a semicolon continues the list only before a full chapter:verse. */
const SEMICOLON = new RegExp(String.raw`^(\s*;\s*)(\d{1,3})${SEP}(\d{1,3})${RANGE}(?!\d)`, 'u');

/** ", 51": a comma continues it only before a bare verse not followed by a capital ("; 2 Peter" starts anew). */
const COMMA = /^(\s*,\s*)(\d{1,3})(?:\s?[-–]\s?(\d{1,3}))?(?![\d:]|\.\d)(?!\s*\p{Lu})/u;

function range(chapter: number, verse: number, endA?: string, endB?: string): { from: VerseRef; to: VerseRef } {
  const from = { chapter, verse };
  let to = from;
  if (endB !== undefined) to = { chapter: Number(endA), verse: Number(endB) };
  else if (endA !== undefined) to = { chapter, verse: Number(endA) };
  // A backwards range ("16-7") is read as the single starting verse.
  if (to.chapter < from.chapter || (to.chapter === from.chapter && to.verse < from.verse)) to = from;
  return { from, to };
}

const valid = (r: { from: VerseRef }) => r.from.chapter > 0 && r.from.verse > 0;

/**
 * Finds Scripture citations in a paragraph, such as "(John 14:9)",
 * "1 Cor 10:12-14", "Eph. 2:18; 2 Peter 1:4", "Ps. 21:29; 95:1-3" and
 * "Luke 2:19, 51". Each piece of a list is its own ref; later pieces
 * inherit the book (and, after a comma, the chapter) of the one before.
 * Unknown book names are ignored.
 */
export function findScriptureRefs(text: string): ScriptureRef[] {
  const refs: ScriptureRef[] = [];
  MAIN.lastIndex = 0;
  for (let m = MAIN.exec(text); m; m = MAIN.exec(text)) {
    const book = douayRheimsBook(m[2] ?? m[3], m[1]);
    if (!book) {
      // "4 Peter 1:2" isn't a book; let a later name in the same span match.
      MAIN.lastIndex = m.index + 1;
      continue;
    }
    const first = { start: m.index, end: m.index + m[0].length, book, ...range(+m[4], +m[5], m[6], m[7]) };
    if (!valid(first)) continue;
    refs.push(first);

    let last = first;
    for (;;) {
      const rest = text.slice(last.end);
      const semi = SEMICOLON.exec(rest);
      const comma = semi ? null : COMMA.exec(rest);
      const c = semi ?? comma;
      if (!c) break;
      const r = semi ? range(+semi[2], +semi[3], semi[4], semi[5]) : range(last.to.chapter, +c[2], c[3]);
      if (!valid(r)) break;
      last = { start: last.end + c[1].length, end: last.end + c[0].length, book, ...r };
      refs.push(last);
    }
    MAIN.lastIndex = last.end;
  }
  return refs;
}
