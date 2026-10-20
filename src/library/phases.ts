import type { Book } from '@/books/books';
import type { Phase, PhaseText } from '@/data/phases';
import { progressFraction } from '@/reading/progress';
import { getState, setState, bumpData } from '@/state/data';

/** A book counts as read from this far in. */
export const READ_THRESHOLD = 0.99;
const TICKS_KEY = 'phaseTicks';

const STOP_WORDS = new Set(['the', 'of', 'on', 'and', 'a', 'an', 'in', 'st', 'saint']);

/** Lowercase words without accents or small connecting words: "St. Cyril's Glaphyra" → cyril, glaphyra. */
export function titleWords(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’]s\b/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 0 && !STOP_WORDS.has(w));
}

/** The first book, in library order, whose title and author carry every word of one of the text's titles. */
export function matchBook(text: PhaseText, books: Book[]): Book | null {
  for (const book of books) {
    const have = new Set(titleWords(`${book.title} ${book.author ?? ''}`));
    if (text.titles.some((t) => titleWords(t).every((w) => have.has(w)))) return book;
  }
  return null;
}

export type ChecklistItem = PhaseText & {
  book: Book | null;
  /** Ticked because its book has been read through. */
  read: boolean;
  ticked: boolean;
};

/** Each phase's texts with their library books and ticks. */
export function checklist(phases: Phase[], books: Book[], ticks: string[]): { phase: Phase; items: ChecklistItem[] }[] {
  const manual = new Set(ticks);
  return phases.map((phase) => ({
    phase,
    items: phase.texts.map((text) => {
      const book = matchBook(text, books);
      const read = !!book && progressFraction(book) >= READ_THRESHOLD;
      return { ...text, book, read, ticked: read || manual.has(text.id) };
    }),
  }));
}

export function getTicks(): string[] {
  return getState<string[]>(TICKS_KEY, []);
}

export function toggleTick(id: string) {
  const ticks = getTicks();
  setState(TICKS_KEY, ticks.includes(id) ? ticks.filter((t) => t !== id) : [...ticks, id]);
  bumpData();
}
