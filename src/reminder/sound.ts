import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';

import { getSettings, updateSettings } from '@/state/settings';

/** Alarm sounds are kept small; a few seconds of audio is plenty. */
export const MAX_SOUND_BYTES = 5 * 1024 * 1024;
/** The reminder module shares this folder (files/alarm-sounds) with the system to play. */
const SOUND_DIR = 'alarm-sounds';

function removeSoundFile(uri: string | null) {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Already gone.
  }
}

/** Picks an audio file and copies it into app storage as the alarm sound. */
export async function chooseAlarmSound(): Promise<'chosen' | 'cancelled' | 'too-large'> {
  const result = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
  if (result.canceled) return 'cancelled';
  const picked = result.assets[0];
  const source = new File(picked.uri);
  const size = picked.size ?? source.size ?? 0;
  if (size > MAX_SOUND_BYTES) return 'too-large';

  const dir = new Directory(Paths.document, SOUND_DIR);
  dir.create({ idempotent: true, intermediates: true });
  // A new name each time gives the sound a new notification channel.
  const dest = new File(dir, `${Date.now()}-${picked.name.replace(/[^\w.-]+/g, '_')}`);
  await source.copy(dest);

  const previous = getSettings().alarmSoundUri;
  updateSettings({ alarmSoundUri: dest.uri, alarmSoundName: picked.name });
  removeSoundFile(previous);
  return 'chosen';
}

/** Goes back to the phone's default notification sound. */
export function resetAlarmSound() {
  const previous = getSettings().alarmSoundUri;
  updateSettings({ alarmSoundUri: null, alarmSoundName: null });
  removeSoundFile(previous);
}
