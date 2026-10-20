import { describe, expect, it } from '@jest/globals';

import type { Highlight } from '@/books/highlights';
import { seedQuotes } from '@/data/quotes';
import { quoteOfTheDay, quotePool } from '@/home/quotes';
import { dayOfYear } from '@/lib/dates';

const highlight = { text: 'God alone suffices.', bookTitle: 'The Way of Perfection', home: true } as Highlight;

describe('quote of the day', () => {
  it('pools the fourteen seed quotes with highlights added to home', () => {
    expect(seedQuotes).toHaveLength(14);
    const pool = quotePool([highlight]);
    expect(pool).toHaveLength(15);
    expect(pool[14]).toEqual({ text: 'God alone suffices.', source: 'The Way of Perfection' });
  });

  it('picks by day of the year, modulo the pool', () => {
    const pool = quotePool([highlight]);
    const date = new Date(2026, 9, 20);
    expect(quoteOfTheDay(pool, date)).toBe(pool[dayOfYear(date) % 15]);
    const next = new Date(2026, 9, 21);
    expect(quoteOfTheDay(pool, next)).toBe(pool[(dayOfYear(date) + 1) % 15]);
  });
});
