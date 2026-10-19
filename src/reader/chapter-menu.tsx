import { FlashList } from '@shopify/flash-list';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Section } from '@/books/books';
import { T } from '@/components/text';
import { useTheme } from '@/theme/theme';

type Entry = { section: Section; label: string; nested: boolean };

/** Chapters, plus § articles for books that have them; untitled books list their sections. */
export function chapterEntries(sections: Section[]): Entry[] {
  const titled = sections.filter((s) => s.chapterTitle || s.articleNumber != null);
  if (titled.length === 0) {
    return sections.map((s) => ({ section: s, label: `Section ${s.idx + 1}`, nested: false }));
  }
  return titled.map((s) => ({
    section: s,
    label: s.chapterTitle ?? `§ ${s.articleNumber}`,
    nested: !s.chapterTitle,
  }));
}

export function ChapterMenu({
  visible,
  sections,
  currentSection,
  onPick,
  onClose,
}: {
  visible: boolean;
  sections: Section[];
  currentSection: number;
  onPick: (section: Section) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const entries = chapterEntries(sections);
  // The entry for the current position: the last one starting at or before it.
  let current = -1;
  entries.forEach((e, i) => {
    if (e.section.idx <= currentSection) current = i;
  });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close chapters" />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.parchment,
              borderColor: colors.gilt,
              marginTop: insets.top + 56,
              marginBottom: insets.bottom + 24,
            },
          ]}>
          <T variant="heading" color="rubric" style={styles.title} accessibilityRole="header">
            Contents
          </T>
          {/* FlashList, not FlatList: FlatList can't scroll above an initialScrollIndex without fixed row heights. */}
          <FlashList
            data={entries}
            keyExtractor={(e) => String(e.section.idx)}
            initialScrollIndex={Math.max(0, current - 3)}
            renderItem={({ item, index }) => (
              <Pressable
                onPress={() => onPick(item.section)}
                accessibilityRole="button"
                accessibilityState={{ selected: index === current }}
                style={({ pressed }) => [
                  styles.row,
                  { borderBottomColor: colors.hairline, backgroundColor: pressed ? colors.parchment2 : 'transparent' },
                ]}>
                <T
                  color={index === current ? 'rubric' : 'ink'}
                  style={item.nested ? styles.nested : undefined}
                  numberOfLines={2}>
                  {item.label}
                </T>
              </Pressable>
            )}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(20,14,8,0.45)', paddingHorizontal: 16 },
  sheet: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 6,
    paddingVertical: 12,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  title: { paddingHorizontal: 16, marginBottom: 6 },
  row: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  nested: { paddingLeft: 16 },
});
