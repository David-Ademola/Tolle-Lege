import { File } from 'expo-file-system';

import { BookWriter } from '@/books/book-writer';
import { parsePlainText } from '@/import/core/text-import';
import type { WorkerMessage } from '@/import/core/types';
import { getOcrEngine } from '@/import/ocr';

export type BookKind = 'pdf' | 'epub' | 'txt' | 'md';

export function kindOf(name: string, mimeType?: string | null): BookKind | null {
  const ext = name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  if (ext === 'pdf' || mimeType === 'application/pdf') return 'pdf';
  if (ext === 'epub' || mimeType === 'application/epub+zip') return 'epub';
  if (ext === 'md' || ext === 'markdown' || mimeType === 'text/markdown') return 'md';
  if (ext === 'txt' || mimeType === 'text/plain') return 'txt';
  return null;
}

export type ImportStatus =
  | { phase: 'opening' }
  | { phase: 'reading'; done: number; total: number; unit: 'page' | 'section' }
  | { phase: 'saving' }
  | { phase: 'done'; bookId: string }
  | { phase: 'error'; message: string };

/** Bytes per piece when handing the file to the WebView. */
const CHUNK = 1 << 20;
const TEXT_BATCH = 500;

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000) as unknown as number[]);
  }
  return btoa(bin);
}

/**
 * One book import. PDF and EPUB are parsed in the importer WebView: the file
 * is sent over in 1 MB base64 pieces (each acknowledged), then paragraphs
 * stream back and are written as they arrive. TXT and MD are parsed here.
 */
export class ImportJob {
  private writer: BookWriter | null = null;
  private ack: (() => void) | null = null;
  private finished = false;
  private unit: 'page' | 'section' = 'page';

  constructor(
    private readonly file: { uri: string; name: string; kind: BookKind },
    private readonly inject: (js: string) => void,
    private readonly onStatus: (s: ImportStatus) => void,
  ) {}

  private get title() {
    return (
      this.file.name
        .replace(/\.[^.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .trim() || 'Untitled'
    );
  }

  private ensureWriter(): BookWriter {
    this.writer ??= BookWriter.create({ title: this.title, author: null });
    return this.writer;
  }

  /** Runs a TXT or MD import without the WebView. */
  async runText() {
    try {
      const text = await new File(this.file.uri).text();
      const paras = parsePlainText(text, this.file.kind === 'md');
      if (paras.length === 0) return this.fail('No readable text was found in this file.');
      const writer = this.ensureWriter();
      for (let i = 0; i < paras.length; i += TEXT_BATCH) {
        writer.append(paras.slice(i, i + TEXT_BATCH));
        this.onStatus({
          phase: 'reading',
          done: Math.min(paras.length, i + TEXT_BATCH),
          total: paras.length,
          unit: 'section',
        });
      }
      await this.complete();
    } catch (e) {
      await this.fail(e instanceof Error ? e.message : String(e));
    }
  }

  async handle(message: WorkerMessage) {
    if (this.finished) return;
    switch (message.type) {
      case 'ready':
        this.sendFile().catch((e) => this.fail(e instanceof Error ? e.message : String(e)));
        break;
      case 'ack':
        this.ack?.();
        break;
      case 'meta':
        this.unit = message.unit;
        if (message.title || message.author) {
          this.ensureWriter().setMeta({ title: message.title ?? this.title, author: message.author });
        }
        this.onStatus({ phase: 'reading', done: 0, total: message.total, unit: message.unit });
        break;
      case 'progress':
        this.onStatus({ phase: 'reading', done: message.done, total: message.total, unit: this.unit });
        break;
      case 'paras':
        this.ensureWriter().append(message.items);
        break;
      case 'done':
        await this.complete();
        break;
      case 'error': {
        const ocr = message.code === 'no-text' && this.file.kind === 'pdf' ? getOcrEngine() : null;
        if (ocr) await this.runOcr(ocr);
        else await this.fail(message.message);
        break;
      }
    }
  }

  private async runOcr(ocr: NonNullable<ReturnType<typeof getOcrEngine>>) {
    await this.writer?.abort();
    this.writer = null;
    try {
      const pages = ocr.recognize(this.file.uri, (done, total) =>
        this.onStatus({ phase: 'reading', done, total, unit: 'page' }),
      );
      for await (const paras of pages) {
        if (this.finished) return;
        this.ensureWriter().append(paras);
      }
      await this.complete();
    } catch (e) {
      await this.fail(e instanceof Error ? e.message : String(e));
    }
  }

  async cancel() {
    if (this.finished) return;
    this.finished = true;
    this.inject('window.importer && importer.cancel(); true;');
    await this.writer?.abort();
    this.cleanup();
  }

  private call(js: string): Promise<void> {
    return new Promise((resolve) => {
      this.ack = resolve;
      this.inject(`${js}; true;`);
    });
  }

  private async sendFile() {
    const file = new File(this.file.uri);
    const size = file.size;
    const handle = file.open();
    try {
      await this.call(`importer.begin(${size})`);
      for (let offset = 0; offset < size && !this.finished; offset += CHUNK) {
        const bytes = await handle.readBytes(Math.min(CHUNK, size - offset));
        await this.call(`importer.chunk(${JSON.stringify(toBase64(bytes))})`);
      }
    } finally {
      handle.close();
    }
    if (!this.finished) this.inject(`importer.run(${JSON.stringify(this.file.kind)}); true;`);
  }

  private async complete() {
    if (this.finished) return;
    this.onStatus({ phase: 'saving' });
    try {
      const writer = this.ensureWriter();
      if (writer.paragraphCount === 0) return await this.fail('No readable text was found in this file.');
      await writer.finish();
      this.finished = true;
      this.cleanup();
      this.onStatus({ phase: 'done', bookId: writer.bookId });
    } catch (e) {
      await this.fail(e instanceof Error ? e.message : String(e));
    }
  }

  private async fail(message: string) {
    if (this.finished) return;
    this.finished = true;
    await this.writer?.abort();
    this.cleanup();
    this.onStatus({ phase: 'error', message });
  }

  /** Deletes the picker's cached copy of the file. */
  private cleanup() {
    try {
      new File(this.file.uri).delete();
    } catch {
      // Already gone, or not ours to delete.
    }
  }
}
