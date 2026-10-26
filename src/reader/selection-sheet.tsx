import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated';

import { addBookmark } from '@/books/bookmarks';
import {
  applyHighlight,
  overlapping,
  removeHighlights,
  setHighlightsHome,
  type Highlight,
  type SelectedSentence,
} from '@/books/highlights';
import { T } from '@/components/text';
import { useSettings } from '@/state/settings';
import { useTheme } from '@/theme/theme';
import { highlightColors, motion } from '@/theme/tokens';

/** Room to leave below the text so its last lines can scroll above the sheet. */
export const SHEET_SPACE = 260;

/**
 * Slides up while sentences are selected: preview, seven colours with their
 * labels, Bookmark, Add to home, Remove highlight and Close.
 */
export function SelectionSheet({
  bookId,
  selected,
  highlights,
  bottomInset,
  onClose,
}: {
  bookId: string;
  selected: SelectedSentence[];
  highlights: Highlight[];
  bottomInset: number;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const { highlightLabels } = useSettings();
  const [pendingHome, setPendingHome] = useState(false);
  const [bookmarkedAt, setBookmarkedAt] = useState<string | null>(null);

  const covered = overlapping(highlights, selected);
  const current = covered.length > 0 && covered.every((h) => h.color === covered[0].color) ? covered[0].color : null;
  const home = covered.length > 0 ? covered.every((h) => h.home) : pendingHome;
  const first = selected[0];
  const firstKey = first ? `${first.para}:${first.start}` : '';

  const toggleHome = () => {
    if (covered.length > 0)
      setHighlightsHome(
        covered.map((h) => h.id),
        !home,
      );
    else setPendingHome(!pendingHome);
  };

  const bookmark = () => {
    if (!first) return;
    addBookmark({
      bookId,
      para: first.para,
      sectionIdx: first.sectionIdx,
      paraIdx: first.paraIdx,
      charStart: first.start,
      text: first.text,
    });
    setBookmarkedAt(firstKey);
  };

  return (
    <Animated.View
      entering={SlideInDown.duration(motion.sheetMs)}
      exiting={SlideOutDown.duration(motion.sheetMs)}
      style={[
        styles.sheet,
        { backgroundColor: colors.parchment2, borderTopColor: colors.gilt, paddingBottom: bottomInset + 12 },
      ]}
      accessibilityViewIsModal={false}>
      <T variant="italic" numberOfLines={2} style={styles.preview}>
        {selected.map((s) => s.text).join(' … ')}
      </T>

      <View style={styles.colors} accessibilityRole="radiogroup" accessibilityLabel="Highlight colour">
        {highlightColors.map((c, i) => (
          <Pressable
            key={c.name}
            onPress={() => applyHighlight(bookId, selected, i, pendingHome)}
            accessibilityRole="radio"
            accessibilityState={{ selected: current === i }}
            accessibilityLabel={`Highlight ${highlightLabels[i] ?? c.name}`}
            style={styles.color}>
            <View style={[styles.ring, { borderColor: current === i ? colors.rubric : 'transparent' }]}>
              <View style={[styles.dot, { backgroundColor: c.dot }]} />
            </View>
            <T variant="caption" numberOfLines={2} style={styles.label}>
              {highlightLabels[i] ?? c.name}
            </T>
          </Pressable>
        ))}
      </View>

      <View style={styles.row}>
        <SheetButton label={bookmarkedAt === firstKey ? 'Bookmarked' : 'Bookmark'} onPress={bookmark} />
        <Pressable
          onPress={toggleHome}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: home }}
          style={styles.check}>
          <View
            style={[styles.box, { borderColor: colors.rubric, backgroundColor: home ? colors.rubric : 'transparent' }]}>
            {home && <T style={[styles.tick, { color: colors.parchment }]}>✓</T>}
          </View>
          <T>Add to home</T>
        </Pressable>
      </View>

      <View style={styles.row}>
        {covered.length > 0 ? (
          <SheetButton label="Remove highlight" onPress={() => removeHighlights(covered.map((h) => h.id))} />
        ) : (
          <View />
        )}
        <SheetButton label="Close" onPress={onClose} strong />
      </View>
    </Animated.View>
  );
}

function SheetButton({ label, onPress, strong }: { label: string; onPress: () => void; strong?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      hitSlop={6}
      style={({ pressed }) => [styles.button, { borderColor: colors.hairline, opacity: pressed ? 0.7 : 1 }]}>
      <T color="rubric" style={strong ? styles.strong : undefined}>
        {label}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 12,
  },
  preview: { lineHeight: 21 },
  colors: { flexDirection: 'row', justifyContent: 'space-between' },
  color: { flex: 1, alignItems: 'center', gap: 2 },
  ring: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 24, height: 24, borderRadius: 12 },
  label: { fontSize: 11, lineHeight: 14, maxWidth: '100%', paddingHorizontal: 1, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40 },
  box: { width: 20, height: 20, borderWidth: 1.5, borderRadius: 3, alignItems: 'center', justifyContent: 'center' },
  tick: { fontSize: 13, lineHeight: 15 },
  button: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 40,
    justifyContent: 'center',
  },
  strong: { fontWeight: '700' },
});
