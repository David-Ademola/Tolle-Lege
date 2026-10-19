import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentType, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import WebViewBase from 'react-native-webview';
import type { AndroidWebViewProps } from 'react-native-webview/lib/WebViewTypes';

import { Button } from '@/components/controls';
import { Screen } from '@/components/screen';
import { T } from '@/components/text';
import type { WorkerMessage } from '@/import/core/types';
import importerHtml from '@/import/generated/importer-html';
import { ImportJob, kindOf, type ImportStatus } from '@/import/import-job';
import { useTheme } from '@/theme/theme';

type WebViewHandle = { injectJavaScript(js: string): void };
/** The package's shared typings intersect every platform's props; this app targets Android. */
const WebView = WebViewBase as unknown as ComponentType<AndroidWebViewProps & { ref?: Ref<WebViewHandle> }>;

/** Gives the importer page a real origin so pdf.js can start its blob worker. */
const BASE_URL = 'https://importer.formation.local/';

function describe(s: ImportStatus): string {
  switch (s.phase) {
    case 'opening':
      return 'Opening the file…';
    case 'reading':
      return s.total ? `Reading ${s.unit} ${s.done} of ${s.total}` : 'Reading…';
    case 'saving':
      return 'Saving…';
    case 'done':
      return 'Added to your library.';
    case 'error':
      return s.message;
  }
}

export default function ImportScreen() {
  const { uri, name, mimeType } = useLocalSearchParams<{ uri: string; name: string; mimeType?: string }>();
  const { colors } = useTheme();
  const kind = kindOf(name ?? '', mimeType);
  const [status, setStatus] = useState<ImportStatus>(
    kind
      ? { phase: 'opening' }
      : { phase: 'error', message: 'Formation Reader can import PDF, EPUB, TXT and MD files.' },
  );
  const web = useRef<WebViewHandle>(null);
  const job = useRef<ImportJob | null>(null);
  /** The importer page can report ready before the job exists. */
  const pageReady = useRef(false);

  useEffect(() => {
    if (!kind || !uri) return;
    const current = new ImportJob(
      { uri, name: name ?? 'Untitled', kind },
      (js) => web.current?.injectJavaScript(js),
      setStatus,
    );
    job.current = current;
    if (kind === 'txt' || kind === 'md') current.runText();
    else if (pageReady.current) current.handle({ type: 'ready' });
    // Leaving the screen mid-import discards the partial book.
    return () => {
      current.cancel();
    };
  }, [kind, uri, name]);

  const onMessage = (data: string) => {
    const message = JSON.parse(data) as WorkerMessage;
    if (message.type === 'ready') pageReady.current = true;
    job.current?.handle(message);
  };

  useEffect(() => {
    if (status.phase === 'done') router.back();
  }, [status.phase]);

  const fraction =
    status.phase === 'reading' && status.total ? status.done / status.total : status.phase === 'saving' ? 1 : 0;
  const failed = status.phase === 'error';

  return (
    <Screen scroll={false}>
      <T variant="title">Adding a book</T>
      <T variant="caption" numberOfLines={2}>
        {name}
      </T>

      {!failed && (
        <View
          style={[styles.track, { backgroundColor: colors.rose }]}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}>
          <View style={[styles.fill, { backgroundColor: colors.rubric, width: `${fraction * 100}%` }]} />
        </View>
      )}
      <T
        variant={failed ? 'body' : 'italic'}
        color={failed ? 'rubric' : 'ink'}
        style={styles.status}
        accessibilityLiveRegion="polite">
        {describe(status)}
      </T>

      <View style={styles.actions}>
        {failed ? (
          <Button label="Back to Library" onPress={() => router.back()} />
        ) : (
          <Button label="Cancel" variant="outline" onPress={() => router.back()} />
        )}
      </View>

      {(kind === 'pdf' || kind === 'epub') && (
        <WebView
          ref={web}
          style={styles.hidden}
          source={{ html: importerHtml, baseUrl: BASE_URL }}
          originWhitelist={['*']}
          javaScriptEnabled
          onMessage={(e) => onMessage(e.nativeEvent.data)}
          onError={() => setStatus({ phase: 'error', message: 'The importer could not start.' })}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  track: { height: 3, borderRadius: 2, marginTop: 28, overflow: 'hidden' },
  fill: { height: 3 },
  status: { marginTop: 12 },
  actions: { marginTop: 28 },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
});
