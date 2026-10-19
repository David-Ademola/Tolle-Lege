import type { ImportedPara } from '@/import/core/types';

/**
 * Extension point for reading scanned PDFs (out of scope for v1).
 *
 * When a PDF has no text layer, ImportJob hands the file to the registered
 * engine instead of failing. An engine would render each page to an image
 * and recognise its text, yielding paragraphs (with `section` set where a
 * chapter starts) in reading order.
 */
export interface OcrEngine {
  recognize(
    fileUri: string,
    onProgress: (donePages: number, totalPages: number) => void,
  ): AsyncIterable<ImportedPara[]>;
}

let engine: OcrEngine | null = null;

export function registerOcrEngine(e: OcrEngine) {
  engine = e;
}

export function getOcrEngine(): OcrEngine | null {
  return engine;
}
