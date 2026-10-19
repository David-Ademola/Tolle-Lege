import { describe, expect, it } from '@jest/globals';

import { again, gotIt, promptFor, shuffled } from '@/reading/flashcards';

describe('flashcards', () => {
  it('shows the first 55% of a sentence, cut back to a word boundary', () => {
    expect(promptFor('For ignorance of the Scriptures is ignorance of Christ.')).toBe('For ignorance of the…');
  });

  it('requeues on Again and drops on Got it', () => {
    expect(again([1, 2, 3])).toEqual([2, 3, 1]);
    expect(gotIt([1, 2, 3])).toEqual([2, 3]);
    expect(shuffled([1, 2, 3, 4], () => 0).sort()).toEqual([1, 2, 3, 4]);
  });
});
