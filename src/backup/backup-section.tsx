import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BackupError, resetProgress, type BackupContents } from '@/backup/backup';
import { exportBackup, pickBackup, restoreFromBackup } from '@/backup/backup-file';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/controls';
import { SectionHeading, T } from '@/components/text';
import { useTheme } from '@/theme/theme';

const dateFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

/** Lets a render happen (e.g. a "Preparing…" line) before blocking work starts. */
const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 50));

const message = (e: unknown) =>
  e instanceof BackupError ? e.message : `Something went wrong: ${e instanceof Error ? e.message : String(e)}`;

/** Settings: export and restore a backup file, and reset reading progress. */
export function BackupSection() {
  const { colors } = useTheme();
  const [includeBooks, setIncludeBooks] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [restoring, setRestoring] = useState<BackupContents | null>(null);
  const [resetting, setResetting] = useState(false);

  const run = async (work: () => Promise<string | null>) => {
    setBusy(true);
    try {
      setStatus(await work());
    } catch (e) {
      setStatus(message(e));
    } finally {
      setBusy(false);
    }
  };

  const doExport = () =>
    run(async () => {
      setStatus(includeBooks ? 'Preparing the backup, with your imported books…' : 'Preparing the backup…');
      await nextFrame();
      await exportBackup(includeBooks);
      return null;
    });

  const doPick = () =>
    run(async () => {
      const contents = await pickBackup();
      if (contents) setRestoring(contents);
      return null;
    });

  const doRestore = (contents: BackupContents) => {
    setRestoring(null);
    void run(async () => {
      setStatus('Restoring…');
      await nextFrame();
      await restoreFromBackup(contents, (p) => setStatus(`Restoring “${p.book}” (${p.done + 1} of ${p.total})…`));
      return 'Backup restored.';
    });
  };

  const backup = restoring?.backup;
  const carriedBooks = backup?.books.filter((b) => b.textFile).length ?? 0;

  return (
    <>
      <SectionHeading>Backup</SectionHeading>
      <T variant="caption" style={styles.hint}>
        One file with your settings, progress, streak, highlights and bookmarks, to keep safe or move to another phone.
      </T>
      <Pressable
        onPress={() => setIncludeBooks(!includeBooks)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: includeBooks }}
        style={styles.check}>
        <View
          style={[
            styles.box,
            {
              borderColor: includeBooks ? colors.rubric : colors.inkSoft,
              backgroundColor: includeBooks ? colors.rubric : 'transparent',
            },
          ]}>
          {includeBooks && <T style={[styles.tick, { color: colors.parchment }]}>✓</T>}
        </View>
        <View style={styles.flex}>
          <T>Include imported books</T>
          <T variant="caption">Their full text, so they come back without importing again. Makes the file larger.</T>
        </View>
      </Pressable>
      <View style={styles.buttons}>
        <Button label="Export a backup" variant="outline" disabled={busy} onPress={() => void doExport()} />
        <Button label="Restore from a backup…" variant="outline" disabled={busy} onPress={() => void doPick()} />
      </View>
      {status && (
        <T variant="caption" color="rubric" style={styles.status} accessibilityLiveRegion="polite">
          {status}
        </T>
      )}

      <SectionHeading>Start over</SectionHeading>
      <Button label="Reset progress…" variant="outline" disabled={busy} onPress={() => setResetting(true)} />

      <ConfirmDialog
        visible={backup != null}
        title="Restore this backup?"
        message={
          backup
            ? `Made ${dateFmt.format(new Date(backup.createdAt))}. Your settings, progress, streak, highlights and bookmarks will be replaced by the backup’s. ${
                carriedBooks > 0
                  ? `${carriedBooks === 1 ? 'Its imported book is' : `Its ${carriedBooks} imported books are`} added if not already here; `
                  : ''
              }books already on this phone stay.`
            : ''
        }
        confirmLabel="Restore"
        onCancel={() => setRestoring(null)}
        onConfirm={() => restoring && doRestore(restoring)}
      />
      <ConfirmDialog
        visible={resetting}
        title="Reset progress?"
        message="Every book goes back to its beginning, and your streak and reading history are cleared. Your books, highlights, bookmarks, phase ticks and settings stay."
        confirmLabel="Reset"
        onCancel={() => setResetting(false)}
        onConfirm={() => {
          setResetting(false);
          resetProgress();
          setStatus('Progress reset.');
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  hint: { marginBottom: 10 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, minHeight: 48 },
  box: { width: 20, height: 20, borderRadius: 3, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  tick: { fontSize: 14, lineHeight: 16 },
  flex: { flex: 1 },
  buttons: { gap: 10, marginTop: 8 },
  status: { marginTop: 10 },
});
