import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { setCurrentBook, type Book } from '@/books/books';
import { HOLD_MS } from '@/components/reorderable-list';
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

export function BookCard({
  book,
  current,
  onRemove,
  onMove,
}: {
  book: Book;
  current: boolean;
  onRemove: () => void;
  /** Moves the book one place up (-1) or down (+1); offered to screen readers in place of dragging. */
  onMove?: (by: -1 | 1) => void;
}) {
  const { colors } = useTheme();
  const subtitle = book.builtin
    ? book.author
    : (book.author ?? `Uploaded · ${book.sectionCount} ${book.sectionCount === 1 ? 'section' : 'sections'}`);
  const open = () => openReader(book.id);
  return (
    // Tapping the card opens the book. A hold is for dragging it into a new
    // place, so it must not open the book when let go.
    <Pressable
      onPress={open}
      onLongPress={() => {}}
      delayLongPress={HOLD_MS}
      accessible={false}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.parchment2,
          borderColor: current ? colors.gilt : colors.hairline,
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      <View
        style={styles.cardText}
        accessible
        accessibilityRole="button"
        accessibilityLabel={[book.title, subtitle, current && 'reading now'].filter(Boolean).join(', ')}
        accessibilityHint="Opens the book"
        accessibilityActions={[
          { name: 'activate' },
          ...(onMove
            ? [
                { name: 'moveUp', label: 'Move up' },
                { name: 'moveDown', label: 'Move down' },
              ]
            : []),
        ]}
        onAccessibilityAction={(e) => {
          const action = e.nativeEvent.actionName;
          if (action === 'activate') open();
          else onMove?.(action === 'moveUp' ? -1 : 1);
        }}>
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
      {book.builtin ? (
        // Built-in books can't be removed; keep the stars lined up.
        <View style={styles.removeButton} />
      ) : (
        <Pressable
          onPress={onRemove}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${book.title}`}
          style={styles.removeButton}>
          <T style={[styles.removeIcon, { color: colors.inkSoft }]}>×</T>
        </Pressable>
      )}
    </Pressable>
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
    gap: 4,
  },
  cardText: { flex: 1, gap: 2 },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 22, lineHeight: 26 },
  removeButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  removeIcon: { fontSize: 32, lineHeight: 36 },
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
