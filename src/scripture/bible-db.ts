import { Directory } from 'expo-file-system';
import {
  defaultDatabaseDirectory,
  deleteDatabaseAsync,
  importDatabaseFromAssetAsync,
  openDatabaseSync,
  type SQLiteDatabase,
} from 'expo-sqlite';

import { BIBLE_VERSION } from '@/scripture/bible-version';

/**
 * The installed copy is named by the table's content hash: the asset import
 * never overwrites an existing file, so a rebuilt table needs a new name.
 */
const PREFIX = 'douay-rheims-';
const BIBLE_DB_NAME = `${PREFIX}${BIBLE_VERSION}.db`;

let opening: Promise<SQLiteDatabase> | null = null;

/**
 * The read-only Douay-Rheims lookup table. On first use the bundled file is
 * copied into the app's database directory (the same import that
 * SQLiteProvider's `assetSource` performs); later launches open it directly.
 */
export function bibleDb(): Promise<SQLiteDatabase> {
  opening ??= importDatabaseFromAssetAsync(BIBLE_DB_NAME, {
    assetId: require('@/assets/bible/douay-rheims.db'),
  }).then(
    () => {
      void removeStaleCopies();
      return openDatabaseSync(BIBLE_DB_NAME);
    },
    (e: unknown) => {
      opening = null; // let the next tap try again
      throw e;
    },
  );
  return opening;
}

/** Deletes copies of earlier versions of the table. */
async function removeStaleCopies() {
  try {
    const dir = new Directory(`file://${defaultDatabaseDirectory}`);
    for (const entry of dir.list()) {
      if (entry.name.startsWith(PREFIX) && entry.name.endsWith('.db') && entry.name !== BIBLE_DB_NAME) {
        await deleteDatabaseAsync(entry.name);
      }
    }
  } catch {
    // Best effort: a stale copy only costs space.
  }
}
