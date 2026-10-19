import { itemsToLines, PdfAssembler, type OutlineEntry, type PdfTextItem } from '@/import/core/pdf-layout';
import type { ImportedPara, ImportErrorCode } from '@/import/core/types';

type PdfJs = typeof import('pdfjs-dist');
type PdfDoc = Awaited<ReturnType<PdfJs['getDocument']>['promise']>;

/** Fewer extracted characters per page than this means a scanned PDF with no text layer. */
const MIN_CHARS_PER_PAGE = 15;

export class ImportError extends Error {
  constructor(
    readonly code: ImportErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export type ParseSink = {
  meta(m: { title: string | null; author: string | null; total: number }): void;
  paras(items: ImportedPara[]): void;
  progress(done: number, total: number): void;
  cancelled(): boolean;
};

async function destinationPage(doc: PdfDoc, dest: unknown): Promise<number | null> {
  try {
    const explicit = typeof dest === 'string' ? await doc.getDestination(dest) : dest;
    if (!Array.isArray(explicit)) return null;
    const ref = explicit[0];
    return typeof ref === 'number' ? ref : await doc.getPageIndex(ref);
  } catch {
    return null;
  }
}

/** Outline entries (top level and one level down) with their 0-based page. */
async function readOutline(doc: PdfDoc): Promise<OutlineEntry[]> {
  const outline = await doc.getOutline().catch(() => null);
  if (!outline) return [];
  const out: OutlineEntry[] = [];
  type Node = { title: string; dest: unknown; items: Node[] };
  const walk = async (nodes: Node[], depth: number) => {
    for (const node of nodes) {
      const page = await destinationPage(doc, node.dest);
      const title = node.title?.replace(/\s+/g, ' ').trim();
      if (page !== null && title) out.push({ title, page });
      if (depth < 1 && node.items?.length) await walk(node.items, depth + 1);
    }
  };
  await walk(outline as unknown as Node[], 0);
  // A single entry is usually just the document title.
  return out.length >= 2 ? out : [];
}

/** Extracts a PDF's text page by page into paragraphs and sections. */
export async function parsePdf(lib: PdfJs, bytes: Uint8Array, sink: ParseSink): Promise<void> {
  const task = lib.getDocument({ data: bytes, disableFontFace: true });
  let doc: PdfDoc;
  try {
    doc = await task.promise;
  } catch (e) {
    if ((e as { name?: string })?.name === 'PasswordException') {
      throw new ImportError('encrypted', 'This PDF is password-protected.');
    }
    throw new ImportError('invalid', 'This file could not be opened as a PDF.');
  }
  try {
    const meta = await doc.getMetadata().catch(() => null);
    const info = (meta?.info ?? {}) as { Title?: string; Author?: string };
    sink.meta({ title: info.Title?.trim() || null, author: info.Author?.trim() || null, total: doc.numPages });

    const assembler = new PdfAssembler(await readOutline(doc));
    let chars = 0;
    let paragraphs = 0;
    const emit = (items: ImportedPara[]) => {
      paragraphs += items.length;
      if (items.length) sink.paras(items);
    };
    for (let i = 1; i <= doc.numPages; i++) {
      if (sink.cancelled()) return;
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const items: PdfTextItem[] = [];
      for (const it of content.items) {
        if (!('str' in it)) continue;
        chars += it.str.trim().length;
        const [, , c, d, x, y] = it.transform as number[];
        items.push({ str: it.str, x, y, width: it.width, height: it.height || Math.hypot(c, d) });
      }
      page.cleanup();
      emit(assembler.addPage(i - 1, itemsToLines(items)));
      sink.progress(i, doc.numPages);
    }
    emit(assembler.finish());
    if (chars < doc.numPages * MIN_CHARS_PER_PAGE || paragraphs === 0) {
      throw new ImportError(
        'no-text',
        'This PDF has no text layer. It looks like scanned page images, which Formation Reader cannot read yet.',
      );
    }
  } finally {
    await task.destroy().catch(() => {});
  }
}
