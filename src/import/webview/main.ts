/**
 * Runs inside the hidden importer WebView (bundled by scripts/build-importer.mjs).
 * Receives the file from the app in base64 pieces, parses PDF (pdf.js) or
 * EPUB (fflate + DOMParser), and posts paragraphs back in batches so the app
 * can write them to SQLite while parsing continues.
 */
import { strFromU8, unzipSync } from 'fflate';

import { ImportError, parsePdf } from '@/import/core/pdf-parse';
import type { ImportedPara, WorkerMessage } from '@/import/core/types';

declare const PDFJS_SRC: string;
declare const PDFJS_WORKER_SRC: string;

type Host = { postMessage(message: string): void };
type Api = {
  begin(size: number): void;
  chunk(base64: string): void;
  run(kind: 'pdf' | 'epub'): void;
  cancel(): void;
};
const w = window as unknown as { ReactNativeWebView: Host; importer: Api };

const post = (m: WorkerMessage) => w.ReactNativeWebView.postMessage(JSON.stringify(m));
const BATCH = 150;
let data: Uint8Array | null = null;
let filled = 0;
let cancelled = false;

w.importer = {
  begin(size) {
    data = new Uint8Array(size);
    filled = 0;
    post({ type: 'ack' });
  },
  chunk(base64) {
    const bin = atob(base64);
    for (let i = 0; i < bin.length; i++) data![filled + i] = bin.charCodeAt(i);
    filled += bin.length;
    post({ type: 'ack' });
  },
  run(kind) {
    const bytes = data!.subarray(0, filled);
    data = null;
    (kind === 'pdf' ? importPdf(bytes) : importEpub(bytes))
      .then(() => !cancelled && post({ type: 'done' }))
      .catch((e: unknown) => {
        const code = e instanceof ImportError ? e.code : 'failed';
        post({ type: 'error', code, message: e instanceof Error ? e.message : String(e) });
      });
  },
  cancel() {
    cancelled = true;
  },
};

/** Collects paragraphs and posts them in batches. */
class Outbox {
  private items: ImportedPara[] = [];
  count = 0;
  add(paras: ImportedPara[]) {
    this.items.push(...paras);
    this.count += paras.length;
    if (this.items.length >= BATCH) this.flush();
  }
  flush() {
    if (this.items.length) post({ type: 'paras', items: this.items });
    this.items = [];
  }
}

// ---- PDF ----------------------------------------------------------------

type PdfJs = typeof import('pdfjs-dist');

async function loadPdfJs(): Promise<PdfJs> {
  const blobUrl = (src: string) => URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
  const lib = (await import(/* @vite-ignore */ blobUrl(PDFJS_SRC))) as PdfJs;
  lib.GlobalWorkerOptions.workerSrc = blobUrl(PDFJS_WORKER_SRC);
  return lib;
}

async function importPdf(bytes: Uint8Array) {
  const outbox = new Outbox();
  await parsePdf(await loadPdfJs(), bytes, {
    meta: (m) => post({ type: 'meta', ...m, unit: 'page' }),
    paras: (items) => outbox.add(items),
    progress: (done, total) => post({ type: 'progress', done, total }),
    cancelled: () => cancelled,
  });
  outbox.flush();
}

// ---- EPUB ---------------------------------------------------------------

function parseXml(source: string, type: DOMParserSupportedType): Document {
  const doc = new DOMParser().parseFromString(source, type);
  if (type !== 'text/html' && doc.getElementsByTagName('parsererror').length) {
    return new DOMParser().parseFromString(source, 'text/html');
  }
  return doc;
}

function resolvePath(base: string, href: string): string {
  const url = new URL(href, `https://epub.local/${base}`);
  return decodeURIComponent(url.pathname.slice(1));
}

const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const FONT = /\.(ttf|otf|woff2?)$/i;

async function importEpub(bytes: Uint8Array) {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch {
    throw new ImportError('invalid', 'This file could not be opened as an EPUB.');
  }
  const read = (path: string) => (files[path] ? strFromU8(files[path]) : null);

  // Font obfuscation also uses encryption.xml; only encrypted text means DRM.
  const encryption = read('META-INF/encryption.xml');
  if (encryption) {
    const refs = [...parseXml(encryption, 'application/xml').getElementsByTagNameNS('*', 'CipherReference')];
    if (refs.some((r) => !FONT.test(r.getAttribute('URI') ?? ''))) {
      throw new ImportError('drm', 'This EPUB is DRM-protected, so its text cannot be read.');
    }
  }

  const container = read('META-INF/container.xml');
  const rootPath =
    container &&
    parseXml(container, 'application/xml').getElementsByTagNameNS('*', 'rootfile')[0]?.getAttribute('full-path');
  const opfSource = rootPath ? read(rootPath) : null;
  if (!rootPath || !opfSource) throw new ImportError('invalid', 'This EPUB is missing its package file.');
  const opf = parseXml(opfSource, 'application/xml');
  const base = rootPath.includes('/') ? rootPath.slice(0, rootPath.lastIndexOf('/') + 1) : '';

  const manifest = new Map<string, string>();
  for (const item of opf.getElementsByTagNameNS('*', 'item')) {
    const id = item.getAttribute('id');
    const href = item.getAttribute('href');
    if (id && href) manifest.set(id, resolvePath(base, href));
  }
  const spine = [...opf.getElementsByTagNameNS('*', 'itemref')]
    .filter((ref) => ref.getAttribute('linear') !== 'no')
    .map((ref) => manifest.get(ref.getAttribute('idref') ?? ''))
    .filter((p): p is string => !!p);

  post({
    type: 'meta',
    title: clean(opf.getElementsByTagNameNS('*', 'title')[0]?.textContent) || null,
    author: clean(opf.getElementsByTagNameNS('*', 'creator')[0]?.textContent) || null,
    total: spine.length,
    unit: 'section',
  });

  const outbox = new Outbox();
  for (let i = 0; i < spine.length; i++) {
    if (cancelled) return;
    const source = read(spine[i]);
    if (source) {
      const doc = parseXml(source, 'application/xhtml+xml');
      const heading = doc.querySelector('h1, h2, h3');
      const paras = [...doc.querySelectorAll('p')].map((p) => clean(p.textContent)).filter(Boolean);
      if (paras.length) {
        outbox.add(
          paras.map((text, j) =>
            j === 0 ? { text, section: { title: clean(heading?.textContent) || null } } : { text },
          ),
        );
      }
    }
    post({ type: 'progress', done: i + 1, total: spine.length });
    // Let the WebView breathe between chapters.
    await new Promise((r) => setTimeout(r, 0));
  }
  if (outbox.count === 0) throw new ImportError('no-text', 'No readable text was found in this EPUB.');
  outbox.flush();
}

post({ type: 'ready' });
