import { describe, expect, it, jest } from '@jest/globals';

import { buildBackup, readBackup, restoreBackup } from '@/backup/backup';
import { BookWriter } from '@/books/book-writer';
import { ensureBuiltins, getBook, removeBook } from '@/books/books';
import { applyHighlight, highlightsForBook } from '@/books/highlights';
import { findInBook, ParagraphStore, paragraphAtWord } from '@/books/paragraphs';
import { searchBooks } from '@/books/search';
import { PdfAssembler, type PdfLine } from '@/import/core/pdf-layout';
import type { ImportedPara } from '@/import/core/types';
import { todayChunk } from '@/reading/progress';
import { sentenceRanges } from '@/text/sentences';

// jest.mock is hoisted above the imports, so the factory loads the helper lazily.
jest.mock('expo-sqlite', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  openDatabaseSync: () => require('@/test-utils/node-sqlite').openNodeDatabase(),
}));

/**
 * The performance pass from the spec: a 2,000-page book through every path
 * whose cost grows with book size. Opt-in (`npm run perf`), as it takes a
 * while. Budgets are for Node on a laptop; a mid-range phone is several
 * times slower, which the budgets leave room for.
 */
const run = process.env.PERF ? describe : describe.skip;

const PAGES = 2000;
const LINES_PER_PAGE = 34;
const WORDS = (
  'grace word truth light faith charity mercy church council father son spirit creation law ' +
  'prophet covenant gospel apostle sacrament prayer wisdom virtue soul reason nature glory peace'
).split(' ');

/** A deterministic word stream, so runs compare. */
let seed = 7;
const word = () => WORDS[(seed = (seed * 1103515245 + 12345) % 2147483648) % WORDS.length];

function line(): string {
  const words = Array.from({ length: 12 }, word);
  return words.join(' ');
}

/** A page as pdf.js hands it over: header, body lines with paragraph gaps, a chapter heading every 40 pages, footer. */
function pdfPage(n: number): PdfLine[] {
  const lines: PdfLine[] = [{ text: 'The Summa of Everything', y: 780, height: 10 }];
  let y = 740;
  if (n % 40 === 0) {
    lines.push({ text: `CHAPTER ${n / 40 + 1}`, y, height: 12 });
    y -= 30;
  }
  for (let i = 0; i < LINES_PER_PAGE; i++) {
    const end = i % 7 === 6;
    lines.push({ text: line() + (end ? '. And so it is.' : ''), y, height: 10 });
    y -= end ? 26 : 14; // a wider gap after the last line of a paragraph
  }
  lines.push({ text: `${n + 1}`, y: 30, height: 10 });
  return lines;
}

function timed<T>(label: string, budgetMs: number, work: () => T): T {
  const start = performance.now();
  const result = work();
  const ms = performance.now() - start;
  console.log(`${label.padEnd(44)} ${ms.toFixed(0).padStart(6)} ms  (budget ${budgetMs})`);
  expect(ms).toBeLessThan(budgetMs);
  return result;
}

async function timedAsync<T>(label: string, budgetMs: number, work: () => Promise<T>): Promise<T> {
  const start = performance.now();
  const result = await work();
  const ms = performance.now() - start;
  console.log(`${label.padEnd(44)} ${ms.toFixed(0).padStart(6)} ms  (budget ${budgetMs})`);
  expect(ms).toBeLessThan(budgetMs);
  return result;
}

run('a 2,000-page book', () => {
  let bookId = '';
  let paras: ImportedPara[] = [];

  it('lays out 2,000 PDF pages into paragraphs and chapters', () => {
    const pages = Array.from({ length: PAGES }, (_, n) => pdfPage(n));
    paras = timed('PDF layout, headers, headings (2,000 pages)', 4000, () => {
      const a = new PdfAssembler([]);
      return [...pages.flatMap((p, i) => a.addPage(i, p)), ...a.finish()];
    });
    const words = paras.reduce((n, p) => n + p.text.split(' ').length, 0);
    console.log(`  ${paras.length} paragraphs, ${paras.filter((p) => p.section).length} sections, ${words} words`);
    expect(paras.filter((p) => p.section).length).toBeGreaterThanOrEqual(PAGES / 40);
  });

  it('writes it in batches and indexes it for search', async () => {
    ensureBuiltins();
    await timedAsync('write + full-text index', 20000, async () => {
      const writer = BookWriter.create({ title: 'The Summa of Everything', author: null });
      for (let i = 0; i < paras.length; i += 500) writer.append(paras.slice(i, i + 500));
      await writer.finish();
      bookId = writer.bookId;
    });
  });

  it('answers reading-time queries quickly at any position', async () => {
    const book = getBook(bookId)!;
    const middle = { ...book, position: Math.floor(book.wordCount / 2) };
    timed("Today's chunk mid-book (60 min)", 100, () => todayChunk(middle, 60, '2026-10-20'));
    timed('paragraph at a word', 50, () => paragraphAtWord(bookId, middle.position));
    const store = new ParagraphStore(bookId);
    timed('reader page of 200 paragraphs', 100, () => store.get(Math.floor(book.paragraphCount / 2)));
    timed('sentence split of a long paragraph', 20, () => sentenceRanges(paras[1000].text.repeat(5)));
    await timedAsync('library search (all books)', 1500, () => searchBooks('mercy church'));
    const hits = await timedAsync('find in book', 1500, () => findInBook(bookId, 'covenant gospel'));
    expect(hits.length).toBeGreaterThan(0);
  });

  it('keeps highlights quick with hundreds of them', () => {
    timed('300 highlights', 3000, () => {
      for (let p = 0; p < 300; p++) {
        const para = p * 20;
        applyHighlight(bookId, [{ para, sectionIdx: 0, paraIdx: 0, start: 0, end: 20, text: 'x' }], p % 7, false);
      }
    });
    expect(timed('highlights for the book', 100, () => highlightsForBook(bookId))).toHaveLength(300);
  });

  it('backs up and restores the whole book', async () => {
    const archive = await timedAsync('backup with book text (zip, in steps)', 15000, () =>
      buildBackup({ includeBooks: true }),
    );
    console.log(`  backup file: ${(archive.length / 1024 / 1024).toFixed(1)} MB`);
    const contents = timed('open backup', 5000, () => readBackup(archive));
    await removeBook(bookId);
    await timedAsync('restore (rebuild book + index)', 25000, () => restoreBackup(contents));
    expect(getBook(bookId)?.paragraphCount).toBe(paras.length);
    expect(highlightsForBook(bookId)).toHaveLength(300);
  });

  it('removes it', async () => {
    await timedAsync('remove book and its index', 10000, () => removeBook(bookId));
  });
});
