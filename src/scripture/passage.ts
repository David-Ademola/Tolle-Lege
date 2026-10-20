import type { ScriptureRef, VerseRef } from '@/scripture/refs';

/** Verses shown on a card before the ellipsis. */
export const MAX_VERSES = 6;

export type Verse = { chapter: number; verse: number; text: string };
/** One quotation on a card: the DR reference, up to MAX_VERSES verses, and whether the range runs on. */
export type Passage = { title: string; verses: Verse[]; more: boolean };

/** The slice of a SQLite database the lookup needs. */
export type BibleSource = { getAllSync<T>(sql: string, ...params: (string | number)[]): T[] };

/**
 * Converts a modern Psalm citation to Douay-Rheims numbering: Psalms 10-146
 * are one lower, Psalm 147:1-11 is DR 146, and 147:12 onward is DR 147 with
 * the verse 11 lower. Other Psalms, and other books, are unchanged.
 */
export function toDouayRheims(book: string, at: VerseRef): VerseRef {
  if (book !== 'Psalms') return at;
  const { chapter, verse } = at;
  if (chapter >= 10 && chapter <= 146) return { chapter: chapter - 1, verse };
  if (chapter === 147) return verse <= 11 ? { chapter: 146, verse } : { chapter: 147, verse: verse - 11 };
  return at;
}

/** "94:1", "94:1-3" or "146:10-147:3". */
export function formatRange(from: VerseRef, to: VerseRef): string {
  const start = `${from.chapter}:${from.verse}`;
  if (to.chapter !== from.chapter) return `${start}-${to.chapter}:${to.verse}`;
  return to.verse === from.verse ? start : `${start}-${to.verse}`;
}

/** Quotes book from..to from the table; a missing verse gives no verses. */
function quote(db: BibleSource, book: string, from: VerseRef, to: VerseRef, label: string): Passage {
  const rows = db.getAllSync<Verse>(
    `SELECT chapter, verse, text FROM verses
     WHERE book = (SELECT id FROM books WHERE name = ?)
       AND (chapter, verse) >= (?, ?) AND (chapter, verse) <= (?, ?)
     ORDER BY chapter, verse LIMIT ?`,
    book,
    from.chapter,
    from.verse,
    to.chapter,
    to.verse,
    MAX_VERSES + 1,
  );
  const more = rows.length > MAX_VERSES;
  const verses = rows.slice(0, MAX_VERSES);
  // A range running past the end of its chapter is titled by what was found.
  const last = verses[verses.length - 1];
  const end = !more && last ? { chapter: last.chapter, verse: last.verse } : to;
  return { title: `${book} ${formatRange(from, end)} (${label})`, verses, more };
}

const sameRef = (a: VerseRef, b: VerseRef) => a.chapter === b.chapter && a.verse === b.verse;

/**
 * The passages a card shows for a citation. Psalm numbers differ between
 * modern Bibles and the Douay-Rheims, and a text may cite either, so a Psalm
 * the mapping renumbers is quoted both ways: converted to Douay-Rheims
 * numbering, and as cited. A reading with no such verse is left out; if
 * neither exists, the one passage left is empty ("not found").
 */
export function lookupPassages(db: BibleSource, ref: ScriptureRef): Passage[] {
  const from = toDouayRheims(ref.book, ref.from);
  const to = toDouayRheims(ref.book, ref.to);
  if (sameRef(from, ref.from) && sameRef(to, ref.to)) return [quote(db, ref.book, from, to, 'Douay-Rheims')];

  const converted = quote(db, ref.book, from, to, 'Douay-Rheims numbering');
  const asCited = quote(db, ref.book, ref.from, ref.to, 'as cited');
  const found = [converted, asCited].filter((p) => p.verses.length > 0);
  return found.length > 0 ? found : [converted];
}

const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export const superscript = (n: number) => [...String(n)].map((d) => SUPERSCRIPT[+d]).join('');
