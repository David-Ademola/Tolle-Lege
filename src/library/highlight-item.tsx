import { useRecyclingState } from '@shopify/flash-list';
import { router } from 'expo-router';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { removeHighlights, setHighlightNote, setHighlightsHome, type Highlight } from '@/books/highlights';
import { T } from '@/components/text';
import { useSettings } from '@/state/settings';
import { useTheme } from '@/theme/theme';
import { fonts, highlightColors } from '@/theme/tokens';

/** "Study as flashcards", shown above the highlights list. */
export function FlashcardsLink() {
  return (
    <Pressable onPress={() => router.push('/flashcards')} accessibilityRole="link" hitSlop={8} style={styles.link}>
      <T variant="italic" color="rubric">
        Study as flashcards
      </T>
    </Pressable>
  );
}

export function HighlightItem({ highlight: h }: { highlight: Highlight }) {
  const { colors } = useTheme();
  const { highlightLabels } = useSettings();
  // Rows are recycled by the list, so the draft note resets when the highlight changes.
  const [note, setNote] = useRecyclingState(h.note, [h.id, h.note]);
  const color = highlightColors[h.color] ?? highlightColors[0];

  const goToText = () =>
    router.push({ pathname: '/reader/[bookId]', params: { bookId: h.bookId, para: String(h.startPara), flash: '1' } });

  return (
    <View style={[styles.item, { borderBottomColor: colors.hairline }]}>
      <View style={styles.labelRow}>
        <View style={[styles.dot, { backgroundColor: color.dot }]} />
        <T variant="caption" color="gilt">
          {highlightLabels[h.color] ?? color.name}
        </T>
      </View>
      <Pressable onPress={goToText} accessibilityRole="button" accessibilityHint="Opens the book at this passage">
        <T style={[styles.text, { backgroundColor: color.wash }]}>{h.text}</T>
      </Pressable>
      <T variant="caption">{h.bookTitle}</T>
      <TextInput
        value={note}
        onChangeText={setNote}
        onEndEditing={() => note !== h.note && setHighlightNote(h.id, note)}
        placeholder="Add a note…"
        placeholderTextColor={colors.inkSoft}
        multiline
        accessibilityLabel="Note"
        style={[styles.note, { color: colors.ink, borderColor: colors.hairline }]}
      />
      <View style={styles.actions}>
        <Action label="Go to text" onPress={goToText} />
        <Action
          label={h.home ? 'Remove from home' : 'Add to home'}
          onPress={() => setHighlightsHome([h.id], !h.home)}
        />
        <Action label="Remove" onPress={() => removeHighlights([h.id])} />
      </View>
    </View>
  );
}

function Action({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={6} style={styles.action}>
      <T variant="caption" color="rubric">
        {label}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { alignSelf: 'flex-end', paddingVertical: 10 },
  item: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, gap: 6 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  text: { alignSelf: 'flex-start', paddingHorizontal: 2 },
  note: {
    fontFamily: fonts.ui,
    fontStyle: 'italic',
    fontSize: 14,
    borderBottomWidth: 1,
    paddingVertical: 4,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  action: { minHeight: 32, justifyContent: 'center' },
});
