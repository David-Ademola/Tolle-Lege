import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { setCurrentBook, type Book } from '@/books/books';
import { T } from '@/components/text';
import { openReader } from '@/library/open-reader';
import { useTheme } from '@/theme/theme';

const PICKER_TYPES = ['application/pdf', 'application/epub+zip', 'text/*', 'application/octet-stream'];

async function addBook() {
  const result = await DocumentPicker.getDocumentAsync({ type: PICKER_TYPES, copyToCacheDirectory: true });
  if (result.canceled) return;
  const file = result.assets[0];
  router.push({ pathname: '/import', params: { uri: file.uri, name: file.name, mimeType: file.mimeType ?? '' } });
}

export function BookCard({ book, current, onRemove }: { book: Book; current: boolean; onRemove: () => void }) {
  const { colors } = useTheme();
  const subtitle = book.builtin
    ? book.author
    : (book.author ?? `Uploaded · ${book.sectionCount} ${book.sectionCount === 1 ? 'section' : 'sections'}`);
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.parchment2, borderColor: current ? colors.gilt : colors.hairline },
      ]}>
      <View style={styles.cardText}>
        <T variant="heading">{book.title}</T>
        {subtitle ? <T variant="caption">{subtitle}</T> : null}
        {current && (
          <T variant="caption" color="gilt">
            reading now
          </T>
        )}
      </View>
      <Pressable
        onPress={() => setCurrentBook(book.id)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={current ? `${book.title} is the current book` : `Make ${book.title} the current book`}
        accessibilityState={{ selected: current }}
        style={styles.iconButton}>
        <T style={[styles.icon, { color: current ? colors.gilt : colors.inkSoft }]}>{current ? '★' : '☆'}</T>
      </Pressable>
      {!book.builtin && (
        <Pressable
          onPress={onRemove}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${book.title}`}
          style={styles.iconButton}>
          <T style={[styles.icon, { color: colors.inkSoft }]}>×</T>
        </Pressable>
      )}
      <Pressable
        onPress={() => openReader(book.id)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Read ${book.title}`}
        style={styles.iconButton}>
        <T style={[styles.icon, { color: colors.rubric }]}>›</T>
      </Pressable>
    </View>
  );
}

export function AddBookCard() {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={addBook}
      accessibilityRole="button"
      accessibilityHint="Import a PDF, EPUB, TXT or MD file"
      style={({ pressed }) => [styles.add, { borderColor: colors.gilt, opacity: pressed ? 0.7 : 1 }]}>
      <T variant="heading" color="rubric">
        + Add a book
      </T>
      <T variant="caption">PDF, EPUB, TXT or MD</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 6,
    padding: 14,
    marginBottom: 10,
    gap: 4,
  },
  cardText: { flex: 1, gap: 2 },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 22, lineHeight: 26 },
  add: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 6,
    padding: 16,
    alignItems: 'center',
    marginTop: 4,
    gap: 2,
  },
});
