/** A paragraph produced by an importer. */
export type ImportedPara = {
  text: string;
  /** Present when this paragraph opens a new section. */
  section?: { title: string | null; articleNumber?: number | null };
};

/** Messages the importer WebView posts back to the app. */
export type WorkerMessage =
  | { type: 'ready' }
  | { type: 'ack' }
  | { type: 'meta'; title: string | null; author: string | null; total: number; unit: 'page' | 'section' }
  | { type: 'progress'; done: number; total: number }
  | { type: 'paras'; items: ImportedPara[] }
  | { type: 'done' }
  | { type: 'error'; code: ImportErrorCode; message: string };

export type ImportErrorCode = 'no-text' | 'encrypted' | 'drm' | 'invalid' | 'failed';
