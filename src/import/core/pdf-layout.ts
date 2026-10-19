import { isHeading, joinHeadings } from '@/import/core/headings';
import type { ImportedPara } from '@/import/core/types';

export type PdfTextItem = { str: string; x: number; y: number; width: number; height: number };
export type PdfLine = { text: string; y: number; height: number };
export type OutlineEntry = { title: string; page: number };

/** A new paragraph starts when the gap between lines exceeds this multiple of the page's median gap. */
const PARAGRAPH_GAP = 1.6;
/** Pages examined for repeated running headers and footers before output starts. */
const LEARN_PAGES = 8;
const EDGE_LINES = 2;
/** Leading headings dropped after an outline entry starts a section (they repeat its title). */
const OUTLINE_HEADING_BUDGET = 3;

const PAGE_NUMBER = /^(page\s+)?(\d+|m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3}))(\s*(of|\/)\s*\d+)?$/i;
const TERMINAL = /[.!?:;"”’)\]]$/;

/** Groups text items, in content order, into lines by their baseline. */
export function itemsToLines(items: PdfTextItem[]): PdfLine[] {
  const lines: PdfLine[] = [];
  let cur: (PdfLine & { endX: number }) | null = null;
  for (const item of items) {
    if (!item.str) continue;
    const h = item.height || 1;
    if (!cur || Math.abs(item.y - cur.y) > Math.max(h, cur.height) * 0.5) {
      if (cur) lines.push(cur);
      cur = { text: item.str, y: item.y, height: h, endX: item.x + item.width };
      continue;
    }
    const gap = item.x - cur.endX;
    const space = gap > h * 0.15 && !/\s$/.test(cur.text) && !/^\s/.test(item.str);
    cur.text += (space ? ' ' : '') + item.str;
    cur.endX = item.x + item.width;
    cur.height = Math.max(cur.height, h);
  }
  if (cur) lines.push(cur);
  return lines
    .map((l) => ({ text: l.text.replace(/\s+/g, ' ').trim(), y: l.y, height: l.height }))
    .filter((l) => l.text);
}

/** Joins a wrapped line, removing a line-end hyphen before a lowercase continuation. */
export function joinLine(a: string, b: string): string {
  if (/\p{L}-$/u.test(a) && /^\p{Ll}/u.test(b)) return a.slice(0, -1) + b;
  return `${a} ${b}`;
}

function median(values: number[]): number {
  if (values.length === 0) return Infinity;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Splits one page's lines into paragraphs at unusually large line gaps. */
export function linesToParagraphs(lines: PdfLine[]): string[] {
  const kept = lines.filter((l) => !PAGE_NUMBER.test(l.text));
  const gaps: number[] = [];
  for (let i = 1; i < kept.length; i++) {
    const g = kept[i - 1].y - kept[i].y;
    if (g > 0) gaps.push(g);
  }
  const limit = median(gaps) * PARAGRAPH_GAP;
  const paras: string[] = [];
  let cur = '';
  kept.forEach((line, i) => {
    const g = i === 0 ? 0 : kept[i - 1].y - line.y;
    if (i > 0 && (g <= 0 || g > limit)) {
      paras.push(cur);
      cur = line.text;
    } else {
      cur = cur ? joinLine(cur, line.text) : line.text;
    }
  });
  if (cur) paras.push(cur);
  return paras;
}

const normalizeEdge = (text: string) => text.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ');

/**
 * Turns pages of lines into a stream of paragraphs and sections.
 *
 * - Running headers and footers repeated across the first pages are dropped.
 * - A paragraph that runs off the bottom of a page continues on the next.
 * - Sections come from the PDF outline when there is one (each entry opens a
 *   section at the first paragraph on or after its page); otherwise from
 *   heading lines such as "CHAPTER IV".
 */
export class PdfAssembler {
  private outline: OutlineEntry[];
  private nextOutline = 0;
  private learning: { page: number; lines: PdfLine[] }[] = [];
  private repeated: Set<string> | null = null;
  private open: ImportedPara | null = null;
  private pendingTitles: string[] = [];
  private headingBuf: string[] = [];
  private headingBudget = 0;
  private pendingSection: { title: string | null } | null = null;
  private out: ImportedPara[] = [];

  constructor(outline: OutlineEntry[]) {
    this.outline = [...outline].sort((a, b) => a.page - b.page);
  }

  /** Adds a page (0-based index) and returns paragraphs that are now final. */
  addPage(page: number, lines: PdfLine[]): ImportedPara[] {
    if (!this.repeated) {
      this.learning.push({ page, lines });
      if (this.learning.length < LEARN_PAGES) return [];
      this.learnEdges();
    } else {
      this.processPage(page, lines);
    }
    return this.drain();
  }

  finish(): ImportedPara[] {
    if (!this.repeated) this.learnEdges();
    this.closeOpen();
    return this.drain();
  }

  private learnEdges() {
    const counts = new Map<string, number>();
    for (const { lines } of this.learning) {
      const edges = new Set(
        [...lines.slice(0, EDGE_LINES), ...lines.slice(-EDGE_LINES)].map((l) => normalizeEdge(l.text)),
      );
      edges.forEach((e) => counts.set(e, (counts.get(e) ?? 0) + 1));
    }
    const pages = this.learning.length;
    const min = Math.max(3, Math.ceil(pages / 2));
    this.repeated = new Set(pages >= 4 ? [...counts].filter(([, n]) => n >= min).map(([e]) => e) : []);
    const buffered = this.learning;
    this.learning = [];
    buffered.forEach(({ page, lines }) => this.processPage(page, lines));
  }

  private processPage(page: number, lines: PdfLine[]) {
    const repeated = this.repeated!;
    const body = lines.filter((l, i) => {
      const atEdge = i < EDGE_LINES || i >= lines.length - EDGE_LINES;
      return !(atEdge && repeated.has(normalizeEdge(l.text)));
    });
    while (this.nextOutline < this.outline.length && this.outline[this.nextOutline].page <= page) {
      this.pendingTitles.push(this.outline[this.nextOutline++].title);
    }
    linesToParagraphs(body).forEach((text, i) => this.addParagraph(text, i === 0));
  }

  private addParagraph(text: string, firstOnPage: boolean) {
    const heading = isHeading(text);
    if (this.outline.length === 0) {
      if (heading) {
        this.closeOpen();
        this.headingBuf.push(text);
        return;
      }
      if (this.headingBuf.length > 0) {
        this.startParagraph(text, { title: joinHeadings(this.headingBuf) });
        this.headingBuf = [];
        return;
      }
    } else {
      if (this.pendingTitles.length > 0) {
        this.closeOpen();
        this.pendingSection = { title: this.pendingTitles.join(' — ') };
        this.pendingTitles = [];
        this.headingBudget = OUTLINE_HEADING_BUDGET;
      }
      // Heading lines right after an outline entry repeat its title.
      if (heading && this.headingBudget > 0) {
        this.headingBudget--;
        return;
      }
      this.headingBudget = 0;
      if (this.pendingSection) {
        this.startParagraph(text, this.pendingSection);
        this.pendingSection = null;
        return;
      }
    }
    if (firstOnPage && this.open && !TERMINAL.test(this.open.text)) {
      this.open.text = joinLine(this.open.text, text);
      return;
    }
    this.startParagraph(text);
  }

  private startParagraph(text: string, section?: { title: string | null }) {
    this.closeOpen();
    this.open = section ? { text, section } : { text };
  }

  private closeOpen() {
    if (this.open) this.out.push(this.open);
    this.open = null;
  }

  private drain(): ImportedPara[] {
    const out = this.out;
    this.out = [];
    return out;
  }
}
