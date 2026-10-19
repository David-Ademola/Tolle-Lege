import { describe, expect, it } from '@jest/globals';

import { headingCase, isHeading, joinHeadings } from '@/import/core/headings';
import { itemsToLines, linesToParagraphs, PdfAssembler, type PdfLine } from '@/import/core/pdf-layout';
import { parsePlainText } from '@/import/core/text-import';

describe('headings', () => {
  it('recognises numbered and all-caps headings', () => {
    expect(isHeading('CHAPTER IV')).toBe(true);
    expect(isHeading('Part 2: The Sacraments')).toBe(true);
    expect(isHeading('REVELATION ITSELF')).toBe(true);
    expect(isHeading('In His goodness and wisdom God chose to reveal Himself.')).toBe(false);
    expect(isHeading('12')).toBe(false);
    expect(isHeading('A'.repeat(80))).toBe(false);
  });

  it('title-cases capitals and keeps numerals', () => {
    expect(headingCase('SACRED SCRIPTURE IN THE LIFE OF THE CHURCH')).toBe(
      'Sacred Scripture in the Life of the Church',
    );
    expect(headingCase('CIVIL SOCIETY')).toBe('Civil Society');
    expect(joinHeadings(['CHAPTER I', 'REVELATION ITSELF'])).toBe('Chapter I: Revelation Itself');
  });
});

const item = (str: string, x: number, y: number, width = str.length * 5) => ({ str, x, y, width, height: 10 });

describe('PDF layout', () => {
  it('groups items into lines by baseline and spaces separated items', () => {
    const lines = itemsToLines([item('Hello', 0, 700), item('world', 40, 700), item('Next', 0, 686)]);
    expect(lines.map((l) => l.text)).toEqual(['Hello world', 'Next']);
  });

  it('breaks paragraphs at gaps over 1.6x the median and joins hyphenated words', () => {
    const lines: PdfLine[] = [
      { text: 'The word of God, which is', y: 700, height: 10 },
      { text: 'the power of God for salva-', y: 686, height: 10 },
      { text: 'tion, is set forth.', y: 672, height: 10 },
      { text: 'A new paragraph begins.', y: 640, height: 10 },
      { text: '17', y: 40, height: 10 },
    ];
    expect(linesToParagraphs(lines)).toEqual([
      'The word of God, which is the power of God for salvation, is set forth.',
      'A new paragraph begins.',
    ]);
  });
});

/** A page with a running header, body lines 14pt apart, and a page-number footer. */
function page(n: number, body: string[]): PdfLine[] {
  return [
    { text: 'Dei Verbum', y: 780, height: 10 },
    ...body.map((text, i) => ({ text, y: 700 - i * 14, height: 10 })),
    { text: `${n + 1}/10`, y: 30, height: 10 },
  ];
}

function assemble(pages: PdfLine[][], outline: { title: string; page: number }[] = []) {
  const a = new PdfAssembler(outline);
  const out = pages.flatMap((lines, i) => a.addPage(i, lines));
  return [...out, ...a.finish()];
}

describe('PdfAssembler', () => {
  // Letters, not digits: digits are normalised away when spotting repeated lines.
  const name = (i: number) => String.fromCharCode(65 + i);
  const filler = (n: number) =>
    Array.from({ length: n }, (_, i) => page(i, [`Line one of page ${name(i)}.`, `Line two of page ${name(i)}.`]));

  it('drops running headers and footers repeated across pages', () => {
    const paras = assemble(filler(6));
    expect(paras.some((p) => /Dei Verbum|\/10/.test(p.text))).toBe(false);
    expect(paras[0].text).toBe('Line one of page A. Line two of page A.');
  });

  it('continues a paragraph that runs over a page break', () => {
    const pages = [
      ...filler(4),
      page(4, ['This sentence runs on to', 'the next']),
      page(5, ['page and ends here.', 'Still the same paragraph.']),
    ];
    const paras = assemble(pages);
    expect(paras.map((p) => p.text)).toContain(
      'This sentence runs on to the next page and ends here. Still the same paragraph.',
    );
  });

  it('opens sections at heading lines when there is no outline', () => {
    const body = ['Body text here.', 'More body text.', 'And more.', 'Still more.', 'Last line.'];
    const pages = [
      ...filler(4),
      [
        { text: 'CHAPTER II', y: 730, height: 10 },
        { text: 'HANDING ON REVELATION', y: 700, height: 10 },
        ...body.map((text, i) => ({ text, y: 660 - i * 14, height: 10 })),
      ],
    ];
    const paras = assemble(pages);
    const opened = paras.find((p) => p.section);
    expect(opened).toEqual({ text: body.join(' '), section: { title: 'Chapter II: Handing on Revelation' } });
  });

  it('maps outline entries to the first paragraph on or after their page', () => {
    const paras = assemble(filler(6), [{ title: 'Second part', page: 3 }]);
    const opened = paras.find((p) => p.section);
    expect(opened).toEqual({ text: 'Line one of page D. Line two of page D.', section: { title: 'Second part' } });
  });
});

describe('plain text import', () => {
  it('splits on blank lines and detects headings', () => {
    const paras = parsePlainText('PREFACE\n\nFirst para\nwrapped.\n\nCHAPTER 1\n\nSecond para.', false);
    expect(paras).toEqual([
      { text: 'First para wrapped.', section: { title: 'Preface' } },
      { text: 'Second para.', section: { title: 'Chapter 1' } },
    ]);
  });

  it('reads Markdown headings and strips markup', () => {
    const paras = parsePlainText('# The Dialogue\nSome **bold** and [a link](http://x).\n\n---\n\n- item one', true);
    expect(paras).toEqual([
      { text: 'Some bold and a link.', section: { title: 'The Dialogue' } },
      { text: 'item one' },
    ]);
  });
});
