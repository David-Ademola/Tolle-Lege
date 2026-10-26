import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { buildBackup, readBackup, restoreBackup, type BackupContents, type RestoreProgress } from '@/backup/backup';
import { dayKey } from '@/lib/dates';
import { getSettings } from '@/state/settings';

const BACKUP_TYPES = ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'];

/** Writes a backup file and opens the share sheet, to save it to Drive, a folder, email… */
export async function exportBackup(includeBooks: boolean): Promise<void> {
  const { alarmSoundUri } = getSettings();
  let soundBytes: Uint8Array | null = null;
  if (alarmSoundUri) {
    try {
      const sound = new File(alarmSoundUri);
      if (sound.exists) soundBytes = await sound.bytes();
    } catch {
      // The sound file has gone; back up without it.
    }
  }
  const bytes = await buildBackup({ includeBooks, soundBytes });
  const file = new File(Paths.cache, `tolle-lege-backup-${dayKey()}.zip`);
  if (file.exists) file.delete();
  file.create();
  file.write(bytes);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/zip', dialogTitle: 'Save your Tolle Lege backup' });
}

/** Lets the user pick a backup file and opens it; null if they cancel. Throws BackupError for a wrong file. */
export async function pickBackup(): Promise<BackupContents | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: BACKUP_TYPES, copyToCacheDirectory: true });
  if (result.canceled) return null;
  return readBackup(await new File(result.assets[0].uri).bytes());
}

/** Restores a picked backup, putting its alarm sound back in app storage first. */
export async function restoreFromBackup(
  contents: BackupContents,
  onProgress?: (p: RestoreProgress) => void,
): Promise<void> {
  const previous = getSettings().alarmSoundUri;
  let alarmSoundUri: string | null = null;
  const sound = contents.backup.alarmSound;
  if (sound && contents.files[sound.file]) {
    const dir = new Directory(Paths.document, 'alarm-sounds');
    dir.create({ idempotent: true, intermediates: true });
    const dest = new File(dir, `${Date.now()}-${sound.name.replace(/[^\w.-]+/g, '_')}`);
    dest.create();
    dest.write(contents.files[sound.file]);
    alarmSoundUri = dest.uri;
  }
  await restoreBackup(contents, { onProgress, alarmSoundUri });
  if (previous && previous !== alarmSoundUri) {
    try {
      new File(previous).delete();
    } catch {
      // Already gone.
    }
  }
}
