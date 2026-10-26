import { strFromU8, strToU8, unzipSync, Zip, ZipDeflate } from 'fflate';

import { BookWriter } from '@/books/book-writer';
import { ensureBuiltins } from '@/books/books';
import { getDb } from '@/db/database';
import type { ImportedPara } from '@/import/core/types';
import { reloadLastRead } from '@/reading/positions';
import { bumpData } from '@/state/data';
import { getSettings, reloadSettings, type Settings } from '@/state/settings';

export const BACKUP_VERSION = 1;
const BACKUP_JSON = 'backup.json';
/** Paragraphs handed to the book writer at a time, so a long book restores in steps. */
const RESTORE_BATCH = 500;
/** Bytes compressed between pauses, so building a big backup never freezes the screen. */
const ZIP_STEP = 256 * 1024;

/** Lets the UI draw a frame. */
const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Zips files a step at a time, pausing between steps. */
async function zipInSteps(files: Record<string, Uint8Array>): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let failure: Error | null = null;
  const zip = new Zip((err, data) => {
    if (err) failure = err;
    else chunks.push(data);
  });
  for (const [name, data] of Object.entries(files)) {
    const entry = new ZipDeflate(name, { level: 6 });
    zip.add(entry);
    if (data.length === 0) entry.push(data, true);
    for (let at = 0; at < data.length; at += ZIP_STEP) {
      entry.push(data.subarray(at, at + ZIP_STEP), at + ZIP_STEP >= data.length);
      await pause();
    }
  }
  zip.end();
  if (failure) throw failure;
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

/** Saved state that is the user's own: streak, current book, last places read, phase ticks. */
const STATE_KEYS = ['streak', 'currentBookId', 'lastRead', 'phaseTicks'];
const isBackedUpState = (key: string) => STATE_KEYS.includes(key) || key.startsWith('lastRead:');

type Row = Record<string, unknown>;

export type BackupBook = {
  id: string;
  title: string;
  author: string | null;
  builtin: boolean;
  position: number;
  sortOrder: number;
  addedAt: number;
  /** Archive path of the book's text, or null if the backup leaves it out. */
  textFile: string | null;
};

export type Backup = {
  app: 'tolle-lege';
  version: number;
  createdAt: number;
  settings: Settings;
  state: Record<string, unknown>;
  books: BackupBook[];
  readingLog: Row[];
  highlights: Row[];
  bookmarks: Row[];
  /** Archive path and original name of the alarm sound, if one was chosen. */
  alarmSound: { file: string; name: string } | null;
};

export class BackupError extends Error {
  constructor(readonly code: 'not-a-backup' | 'too-new') {
    super(
      code === 'too-new'
        ? 'This backup comes from a newer version of Tolle Lege. Update the app, then restore it.'
        : 'This file isn’t a Tolle Lege backup.',
    );
  }
}

/** A book's paragraphs as an importer would hand them over, so it can be rebuilt exactly. */
export function bookParagraphs(bookId: string): ImportedPara[] {
  const rows = getDb().getAllSync<{ text: string; paraIdx: number; title: string | null; article: number | null }>(
    `SELECT p.text, p.para_idx AS paraIdx, s.chapter_title AS title, s.article_number AS article
     FROM paragraphs p JOIN sections s ON s.book_id = p.book_id AND s.idx = p.section_idx
     WHERE p.book_id = ? ORDER BY p.idx`,
    bookId,
  );
  return rows.map((r) =>
    r.paraIdx === 0 ? { text: r.text, section: { title: r.title, articleNumber: r.article } } : { text: r.text },
  );
}

/**
 * Everything worth keeping, as one zip archive: settings, progress,
 * streak, highlights, bookmarks and, if asked, the text of imported books
 * (built-in books ship with the app). `soundBytes` is the alarm sound.
 */
export async function buildBackup(options: {
  includeBooks: boolean;
  soundBytes?: Uint8Array | null;
}): Promise<Uint8Array> {
  const db = getDb();
  const settings = getSettings();
  const files: Record<string, Uint8Array> = {};

  const books = db
    .getAllSync<{
      id: string;
      title: string;
      author: string | null;
      builtin: number;
      position: number;
      sortOrder: number;
      addedAt: number;
    }>(
      `SELECT id, title, author, builtin, position, sort_order AS sortOrder, added_at AS addedAt
       FROM books WHERE ready = 1 ORDER BY sort_order, num`,
    )
    .map((b, i): BackupBook => {
      const textFile = !b.builtin && options.includeBooks ? `books/${i}.json` : null;
      return { ...b, builtin: !!b.builtin, textFile };
    });
  for (const b of books) {
    if (b.textFile) {
      files[b.textFile] = strToU8(JSON.stringify(bookParagraphs(b.id)));
      await pause();
    }
  }

  const state: Record<string, unknown> = {};
  for (const { key, value } of db.getAllSync<{ key: string; value: string }>('SELECT key, value FROM app_state')) {
    if (isBackedUpState(key)) state[key] = JSON.parse(value);
  }

  let alarmSound: Backup['alarmSound'] = null;
  if (options.soundBytes && settings.alarmSoundName) {
    alarmSound = { file: 'sound/alarm', name: settings.alarmSoundName };
    files[alarmSound.file] = options.soundBytes;
  }

  const backup: Backup = {
    app: 'tolle-lege',
    version: BACKUP_VERSION,
    createdAt: Date.now(),
    settings,
    state,
    books,
    readingLog: db.getAllSync<Row>('SELECT * FROM reading_log'),
    highlights: db.getAllSync<Row>('SELECT * FROM highlights'),
    bookmarks: db.getAllSync<Row>('SELECT * FROM bookmarks'),
    alarmSound,
  };
  files[BACKUP_JSON] = strToU8(JSON.stringify(backup));
  return zipInSteps(files);
}

export type BackupContents = { backup: Backup; files: Record<string, Uint8Array> };

/** Opens a backup archive and checks it is one this version can restore. */
export function readBackup(bytes: Uint8Array): BackupContents {
  let files: Record<string, Uint8Array>;
  let backup: Backup;
  try {
    files = unzipSync(bytes);
    backup = JSON.parse(strFromU8(files[BACKUP_JSON]));
  } catch {
    throw new BackupError('not-a-backup');
  }
  if (backup?.app !== 'tolle-lege' || !Array.isArray(backup.books)) throw new BackupError('not-a-backup');
  if (backup.version > BACKUP_VERSION) throw new BackupError('too-new');
  return { backup, files };
}

/** Columns a table really has, so a backup file can't smuggle names into SQL. */
function columnsOf(table: string): Set<string> {
  return new Set(
    getDb()
      .getAllSync<{ name: string }>(`PRAGMA table_info(${table})`)
      .map((c) => c.name),
  );
}

function insertRows(table: string, rows: Row[]) {
  const allowed = columnsOf(table);
  const db = getDb();
  for (const row of rows) {
    const cols = Object.keys(row).filter((c) => allowed.has(c));
    if (cols.length === 0) continue;
    db.runSync(
      `INSERT OR REPLACE INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
      cols.map((c) => row[c] as string | number | null),
    );
  }
}

export type RestoreProgress = { book: string; done: number; total: number };

/**
 * Restores a backup: imported books it carries that aren't on this phone
 * are rebuilt (in steps, off the UI thread); then settings, progress,
 * streak, highlights and bookmarks are replaced by the backup's. Books
 * already on the phone are kept. The caller writes the backup's alarm
 * sound (`backup.alarmSound`) to storage first and passes its URI.
 */
export async function restoreBackup(
  { backup, files }: BackupContents,
  options: { onProgress?: (p: RestoreProgress) => void; alarmSoundUri?: string | null } = {},
): Promise<void> {
  const db = getDb();
  ensureBuiltins();
  const onDevice = () =>
    new Set(db.getAllSync<{ id: string }>('SELECT id FROM books WHERE ready = 1').map((b) => b.id));

  // 1. Books whose text is in the backup and missing here.
  const present = onDevice();
  const toRebuild = backup.books.filter((b) => !b.builtin && b.textFile && files[b.textFile] && !present.has(b.id));
  for (const [i, book] of toRebuild.entries()) {
    options.onProgress?.({ book: book.title, done: i, total: toRebuild.length });
    const paras: ImportedPara[] = JSON.parse(strFromU8(files[book.textFile!]));
    const writer = BookWriter.create(
      { title: book.title, author: book.author },
      { id: book.id, addedAt: book.addedAt },
    );
    try {
      for (let at = 0; at < paras.length; at += RESTORE_BATCH) writer.append(paras.slice(at, at + RESTORE_BATCH));
      await writer.finish();
    } catch (e) {
      await writer.abort();
      throw e;
    }
  }

  // 2. Everything else, all at once.
  const books = onDevice();
  db.withTransactionSync(() => {
    for (const b of backup.books) {
      if (books.has(b.id)) {
        db.runSync('UPDATE books SET position = ?, sort_order = ? WHERE id = ?', b.position, b.sortOrder, b.id);
      }
    }
    // Books kept from this phone go after the backup's, in their own order.
    const order = db.getAllSync<{ id: string }>('SELECT id FROM books ORDER BY sort_order, num');
    order.forEach((b, i) => db.runSync('UPDATE books SET sort_order = ? WHERE id = ?', i + 1, b.id));

    db.runSync('DELETE FROM reading_log');
    insertRows('reading_log', backup.readingLog ?? []);
    db.runSync('DELETE FROM highlights');
    insertRows(
      'highlights',
      (backup.highlights ?? []).filter((h) => books.has(h.book_id as string)),
    );
    db.runSync('DELETE FROM bookmarks');
    insertRows(
      'bookmarks',
      (backup.bookmarks ?? []).filter((m) => books.has(m.book_id as string)),
    );

    db.runSync(
      `DELETE FROM app_state WHERE key IN (${STATE_KEYS.map(() => '?').join(', ')}) OR key LIKE 'lastRead:%'`,
      STATE_KEYS,
    );
    for (const [key, value] of Object.entries(backup.state ?? {})) {
      if (isBackedUpState(key)) {
        db.runSync('INSERT OR REPLACE INTO app_state (key, value) VALUES (?, ?)', key, JSON.stringify(value));
      }
    }

    const settings = { ...backup.settings, alarmSoundUri: options.alarmSoundUri ?? null };
    if (!options.alarmSoundUri) settings.alarmSoundName = null;
    db.runSync(
      'INSERT INTO settings (id, json) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json',
      JSON.stringify(settings),
    );
  });

  reloadSettings();
  reloadLastRead();
  bumpData();
}

/**
 * Starts reading over: every book back to its beginning, and the streak,
 * daily log and last places read cleared. Books, highlights, bookmarks,
 * phase ticks and settings stay.
 */
export function resetProgress() {
  const db = getDb();
  db.withTransactionSync(() => {
    db.runSync('UPDATE books SET position = 0');
    db.runSync('DELETE FROM reading_log');
    db.runSync("DELETE FROM app_state WHERE key IN ('streak', 'lastRead', 'todayScroll') OR key LIKE 'lastRead:%'");
  });
  reloadLastRead();
  bumpData();
}
