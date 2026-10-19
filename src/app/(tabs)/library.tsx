import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { listBookmarks, removeBookmark } from '@/books/bookmarks';
import { getCurrentBookId, listBooks, removeBook, setCurrentBook, type Book } from '@/books/books';
import { MIN_QUERY, searchBooks, type SearchHit } from '@/books/search';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Screen } from '@/components/screen';
import { SectionHeading, T } from '@/components/text';
import { useDataVersion, useQuery } from '@/state/data';
import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

const SEARCH_DELAY_MS = 300;
const PICKER_TYPES = ['application/pdf', 'application/epub+zip', 'text/*', 'application/octet-stream'];

async function addBook() {
  const result = await DocumentPicker.getDocumentAsync({ type: PICKER_TYPES, copyToCacheDirectory: true });
  if (result.canceled) return;
  const file = result.assets[0];
  router.push({ pathname: '/import', params: { uri: file.uri, name: file.name, mimeType: file.mimeType ?? '' } });
}

function openReader(bookId: string, para?: number, extra: { q?: string; flash?: boolean } = {}) {
  router.push({
    pathname: '/reader/[bookId]',
    params: {
      bookId,
      ...(para !== undefined && { para: String(para) }),
      ...(extra.q && { q: extra.q }),
      ...(extra.flash && { flash: '1' }),
    },
  });
}

export default function LibraryScreen() {
  const { colors } = useTheme();
  const version = useDataVersion();
  const { books, currentId, bookmarks } = useQuery(() => ({
    books: listBooks(),
    currentId: getCurrentBookId(),
    bookmarks: listBookmarks(),
  }));
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ query: string; hits: SearchHit[] } | null>(null);
  const [removing, setRemoving] = useState<Book | null>(null);

  useEffect(() => {
    if (query.trim().length < MIN_QUERY) return;
    let live = true;
    const timer = setTimeout(() => {
      searchBooks(query).then((hits) => live && setFound({ query, hits }));
    }, SEARCH_DELAY_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query, version]);

  const searching = query.trim().length >= MIN_QUERY;
  const hits = searching && found?.query === query ? found.hits : null;

  return (
    <Screen>
      <T variant="title">Library</T>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search all books…"
        placeholderTextColor={colors.inkSoft}
        returnKeyType="search"
        autoCorrect={false}
        accessibilityLabel="Search all books"
        style={[styles.search, { color: colors.ink, borderColor: colors.hairline, backgroundColor: colors.parchment2 }]}
      />

      {searching && (
        <View style={styles.results}>
          {hits === null ? (
            <T variant="caption">Searching…</T>
          ) : hits.length === 0 ? (
            <T variant="caption">No passages found.</T>
          ) : (
            <>
              <T variant="caption">{hits.length === 60 ? 'First 60 passages' : `${hits.length} passages`}</T>
              {hits.map((h) => (
                <Pressable
                  key={`${h.bookId}:${h.idx}`}
                  onPress={() => openReader(h.bookId, h.idx, { q: query.trim() })}
                  accessibilityRole="button"
                  accessibilityHint="Opens the book at this passage"
                  style={({ pressed }) => [styles.hit, { borderBottomColor: colors.hairline, opacity: pressed ? 0.7 : 1 }]}>
                  <T variant="caption" color="gilt">
                    {h.bookTitle}
                  </T>
                  <T style={styles.snippet}>
                    {h.before}
                    <T color="rubric">{h.match}</T>
                    {h.after}
                  </T>
                </Pressable>
              ))}
            </>
          )}
        </View>
      )}

      <SectionHeading>Books</SectionHeading>
      {books.map((book) => (
        <BookCard
          key={book.id}
          book={book}
          current={book.id === currentId}
          onRemove={() => setRemoving(book)}
        />
      ))}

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

      {bookmarks.length > 0 && (
        <>
          <SectionHeading>Bookmarks</SectionHeading>
          {bookmarks.map((m) => (
            <View key={m.id} style={[styles.mark, { borderBottomColor: colors.hairline }]}>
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
          ))}
        </>
      )}

      <ConfirmDialog
        visible={removing !== null}
        title="Remove this book?"
        message={`“${removing?.title ?? ''}” and its highlights will be removed from your library. Your reading history stays.`}
        confirmLabel="Remove"
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) void removeBook(removing.id);
          setRemoving(null);
        }}
      />
    </Screen>
  );
}

function BookCard({ book, current, onRemove }: { book: Book; current: boolean; onRemove: () => void }) {
  const { colors } = useTheme();
  const subtitle = book.builtin
    ? book.author
    : (book.author ?? `Uploaded · ${book.sectionCount} ${book.sectionCount === 1 ? 'section' : 'sections'}`);
  return (
    <View style={[styles.card, { backgroundColor: colors.parchment2, borderColor: current ? colors.gilt : colors.hairline }]}>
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

const styles = StyleSheet.create({
  search: {
    marginTop: 16,
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.ui,
    fontSize: 15,
  },
  results: { marginTop: 12, gap: 4 },
  hit: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  snippet: { marginTop: 2 },
  card: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 6, padding: 14, marginBottom: 10, gap: 4 },
  cardText: { flex: 1, gap: 2 },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 22, lineHeight: 26 },
  mark: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  flex: { flex: 1, gap: 2 },
  add: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 6, padding: 16, alignItems: 'center', marginTop: 4, gap: 2 },
});
