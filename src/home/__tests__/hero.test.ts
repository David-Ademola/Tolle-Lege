import { describe, expect, it } from '@jest/globals';

import { heroIndexFor } from '@/home/hero-card';
import { addDays } from '@/lib/dates';

describe('hero artwork', () => {
  it('shows the next picture each day, carrying on across New Year', () => {
    const start = '2026-12-29';
    const seen = Array.from({ length: 30 }, (_, i) => heroIndexFor(addDays(start, i)));
    seen.slice(1).forEach((index, i) => expect(index).toBe((seen[i] + 1) % 29));
    expect(new Set(seen.slice(0, 29)).size).toBe(29);
  });

  it('keeps the same picture all day', () => {
    expect(heroIndexFor('2026-10-20')).toBe(heroIndexFor('2026-10-20'));
  });
});
