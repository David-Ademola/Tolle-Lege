import { Pressable, StyleSheet, View } from 'react-native';

import { removeBookmark, type Bookmark } from '@/books/bookmarks';
import type { SearchHit } from '@/books/search';
import { T } from '@/components/text';
import { openReader } from '@/library/open-reader';
import { useTheme } from '@/theme/theme';

/** A passage found by searching all books; opens the reader there with find pre-filled. */
export function SearchHitRow({ hit, query }: { hit: SearchHit; query: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => openReader(hit.bookId, hit.idx, { q: query.trim() })}
      accessibilityRole="button"
      accessibilityHint="Opens the book at this passage"
      style={({ pressed }) => [styles.row, { borderBottomColor: colors.hairline, opacity: pressed ? 0.7 : 1 }]}>
      <T variant="caption" color="gilt">
        {hit.bookTitle}
      </T>
      <T>
        {hit.before}
        <T color="rubric">{hit.match}</T>
        {hit.after}
      </T>
    </Pressable>
  );
}

export function BookmarkRow({ bookmark: m }: { bookmark: Bookmark }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, styles.bookmark, { borderBottomColor: colors.hairline }]}>
      <Pressable
        onPress={() => openReader(m.bookId, m.para, { flash: true })}
        accessibilityRole="button"
        accessibilityHint="Opens the book at this bookmark"
        style={({ pressed }) => [styles.flex, { opacity: pressed ? 0.7 : 1 }]}>
        <T variant="caption" color="gilt">
          {m.bookTitle}
        </T>
        <T numberOfLines={2}>{m.text}</T>
      </Pressable>
      <Pressable
        onPress={() => removeBookmark(m.id)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Remove bookmark"
        style={styles.iconButton}>
        <T style={[styles.icon, { color: colors.inkSoft }]}>×</T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, gap: 2 },
  bookmark: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1, gap: 2 },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 22, lineHeight: 26 },
});
