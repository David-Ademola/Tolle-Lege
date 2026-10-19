import { describe, expect, it } from '@jest/globals';

import { rangeAt, sentenceRanges } from '@/text/sentences';

const split = (text: string) => sentenceRanges(text).map((r) => text.slice(r.start, r.end));

describe('sentenceRanges', () => {
  it('splits on . ! ? followed by space', () => {
    expect(split('One. Two! Three? Four')).toEqual(['One. ', 'Two! ', 'Three? ', 'Four']);
  });

  it('keeps closing quotes with the sentence', () => {
    expect(split('He said "go." Then he left.')).toEqual(['He said "go." ', 'Then he left.']);
    expect(split('It is “finished.” Rest.')).toEqual(['It is “finished.” ', 'Rest.']);
  });

  it('does not split after listed abbreviations', () => {
    expect(split('So said St. John and Fr. Brown. Next.')).toEqual(['So said St. John and Fr. Brown. ', 'Next.']);
    expect(split('See p. 4 and Cf. Augustine. Done.')).toEqual(['See p. 4 and Cf. Augustine. ', 'Done.']);
  });

  it('keeps Scripture citations inside the sentence', () => {
    const text =
      'Through this revelation, therefore, the invisible God (see Col. 1;15, 1 Tim. 1:17) speaks to men. Then more.';
    expect(split(text)).toHaveLength(2);
  });

  it('tiles the whole text', () => {
    const text = '  Leading space. Middle one.  Trailing  ';
    const ranges = sentenceRanges(text);
    expect(ranges[0].start).toBe(0);
    expect(ranges[ranges.length - 1].end).toBe(text.length);
    for (let i = 1; i < ranges.length; i++) expect(ranges[i].start).toBe(ranges[i - 1].end);
  });

  it('does not end a sentence at a period with no following space', () => {
    expect(split('Version 1.5 is out. Yes.')).toEqual(['Version 1.5 is out. ', 'Yes.']);
  });
});

describe('rangeAt', () => {
  it('finds the range containing a character', () => {
    const ranges = sentenceRanges('One. Two. Three.');
    expect(rangeAt(ranges, 0)).toBe(0);
    expect(rangeAt(ranges, 5)).toBe(1);
    expect(rangeAt(ranges, 15)).toBe(2);
  });
});
