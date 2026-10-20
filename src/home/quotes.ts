import type { Highlight } from '@/books/highlights';
import { seedQuotes, type Quote } from '@/data/quotes';
import { dayOfYear } from '@/lib/dates';

/** The built-in quotes, then the user's highlights marked "Add to home". */
export function quotePool(homeHighlights: Highlight[]): Quote[] {
  return [...seedQuotes, ...homeHighlights.map((h) => ({ text: h.text, source: h.bookTitle }))];
}

/** One quote a day, stepping through the pool. */
export function quoteOfTheDay(pool: Quote[], date: Date = new Date()): Quote {
  return pool[dayOfYear(date) % pool.length];
}
