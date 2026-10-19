import type { ImportedPara } from '@/import/core/types';
import { countWords } from '@/text/words';

export type SectionRow = [
  bookId: string,
  idx: number,
  chapterTitle: string | null,
  articleNumber: number | null,
  firstPara: number,
];
export type ParagraphRow = [
  bookId: string,
  idx: number,
  sectionIdx: number,
  paraIdx: number,
  wordStart: number,
  wordCount: number,
  text: string,
];

export const SECTION_COLUMNS = ['book_id', 'idx', 'chapter_title', 'article_number', 'first_para'];
export const PARAGRAPH_COLUMNS = ['book_id', 'idx', 'section_idx', 'para_idx', 'word_start', 'word_count', 'text'];

/**
 * Turns a stream of imported paragraphs into section and paragraph rows,
 * keeping running counts of sections, paragraphs and words.
 */
export class BookBuilder {
  sections = 0;
  paragraphs = 0;
  words = 0;
  hasArticles = false;
  private paraInSection = 0;

  constructor(readonly bookId: string) {}

  add(paras: ImportedPara[]): { sections: SectionRow[]; paragraphs: ParagraphRow[] } {
    const sections: SectionRow[] = [];
    const paragraphs: ParagraphRow[] = [];
    for (const p of paras) {
      if (p.section || this.sections === 0) {
        const articleNumber = p.section?.articleNumber ?? null;
        if (articleNumber !== null) this.hasArticles = true;
        sections.push([this.bookId, this.sections++, p.section?.title ?? null, articleNumber, this.paragraphs]);
        this.paraInSection = 0;
      }
      const n = countWords(p.text);
      paragraphs.push([this.bookId, this.paragraphs++, this.sections - 1, this.paraInSection++, this.words, n, p.text]);
      this.words += n;
    }
    return { sections, paragraphs };
  }
}

/** "(?, ?), (?, ?)" for a multi-row INSERT. */
export function valuesSql(columns: number, rows: number): string {
  const one = `(${new Array(columns).fill('?').join(', ')})`;
  return new Array(rows).fill(one).join(', ');
}

/** Rows per INSERT statement, well under SQLite's bound-parameter limit. */
export const ROWS_PER_INSERT = 100;

export function* insertStatements(table: string, columns: string[], rows: unknown[][]) {
  for (let i = 0; i < rows.length; i += ROWS_PER_INSERT) {
    const batch = rows.slice(i, i + ROWS_PER_INSERT);
    yield {
      sql: `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${valuesSql(columns.length, batch.length)}`,
      params: batch.flat() as (string | number | null)[],
    };
  }
}
