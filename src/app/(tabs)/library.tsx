import { FlashList } from '@shopify/flash-list';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { listBookmarks } from '@/books/bookmarks';
import { getCurrentBookId, listBooks, moveBook, removeBook, type Book } from '@/books/books';
import { listHighlights } from '@/books/highlights';
import { MIN_QUERY, searchBooks, type SearchHit } from '@/books/search';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ReorderableList } from '@/components/reorderable-list';
import { Paper } from '@/components/screen';
import { Segments } from '@/components/segments';
import { SwipePager } from '@/components/swipe-pager';
import { T } from '@/components/text';
import { phases } from '@/data/phases';
import { AddBookCard, BookCard } from '@/library/book-card';
import { filterBookmarks, filterHighlights } from '@/library/filters';
import { FlashcardsLink, HighlightItem } from '@/library/highlight-item';
import { BookmarkRow, SearchHitRow } from '@/library/list-items';
import { PhaseBlock } from '@/library/phase-list';
import { checklist, getTicks } from '@/library/phases';
import { getState, setState, useDataVersion, useQuery } from '@/state/data';
import { useSettings } from '@/state/settings';
import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

type Segment = 'books' | 'highlights' | 'bookmarks' | 'phases';
/** Left to right, as the tabs appear; swiping moves along this order. */
const ORDER: Segment[] = ['books', 'highlights', 'bookmarks', 'phases'];

const SEARCH_DELAY_MS = 300;
const SEGMENT_KEY = 'librarySegment';
const PLACEHOLDER: Record<Segment, string> = {
  books: 'Search all books…',
  highlights: 'Filter highlights…',
  bookmarks: 'Filter bookmarks…',
  phases: 'Filter texts…',
};

export default function LibraryScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { highlightLabels } = useSettings();
  const version = useDataVersion();
  const { books, currentId, bookmarks, highlights, ticks } = useQuery(() => ({
    books: listBooks(),
    currentId: getCurrentBookId(),
    bookmarks: listBookmarks(),
    highlights: listHighlights(),
    ticks: getTicks(),
  }));
  const [segment, setSegment] = useState<Segment>(() => getState<Segment>(SEGMENT_KEY, 'books'));
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ query: string; hits: SearchHit[] } | null>(null);
  const [removing, setRemoving] = useState<Book | null>(null);

  const chooseSegment = (s: Segment) => {
    setSegment(s);
    setState(SEGMENT_KEY, s);
  };

  // Searching the text of all books is only for the Books segment; the
  // others filter their own lists as you type.
  const searching = segment === 'books' && query.trim().length >= MIN_QUERY;
  useEffect(() => {
    if (!searching) return;
    let live = true;
    const timer = setTimeout(() => {
      searchBooks(query).then((hits) => live && setFound({ query, hits }));
    }, SEARCH_DELAY_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [searching, query, version]);
  const hits = searching && found?.query === query ? found.hits : null;

  const column = styles.column;
  let list: ReactNode;
  if (segment === 'books' && searching) {
    list = (
      <FlashList
        data={hits ?? []}
        keyExtractor={(h) => `${h.bookId}:${h.idx}`}
        renderItem={({ item }) => (
          <View style={column}>
            <SearchHitRow hit={item} query={query} />
          </View>
        )}
        ListHeaderComponent={
          <T variant="caption" style={[column, styles.status]}>
            {hits === null
              ? 'Searching…'
              : hits.length === 0
                ? 'No passages found.'
                : hits.length === 60
                  ? 'First 60 passages'
                  : `${hits.length} passages`}
          </T>
        }
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      />
    );
  } else if (segment === 'books') {
    // Hold a book to drag it into place; Today's book chips follow this order.
    list = (
      <ReorderableList
        data={books}
        keyExtractor={(b) => b.id}
        onMove={(from, to) => moveBook(books[from].id, to)}
        gap={10}
        rowStyle={column}
        liftStyle={[styles.lift, { backgroundColor: colors.parchment2 }]}
        renderItem={(item, index) => (
          <BookCard
            book={item}
            current={item.id === currentId}
            onRemove={() => setRemoving(item)}
            onMove={(by) => moveBook(item.id, index + by)}
          />
        )}
        footer={
          <View style={column}>
            <AddBookCard />
            {books.length > 1 && (
              <T variant="caption" style={styles.hint}>
                Hold a book to move it.
              </T>
            )}
          </View>
        }
        contentContainerStyle={styles.content}
      />
    );
  } else if (segment === 'highlights') {
    const shown = filterHighlights(highlights, query, highlightLabels);
    list = (
      <FlashList
        data={shown}
        keyExtractor={(h) => String(h.id)}
        renderItem={({ item }) => (
          <View style={column}>
            <HighlightItem highlight={item} />
          </View>
        )}
        ListHeaderComponent={
          highlights.length > 0 ? (
            <View style={column}>
              <FlashcardsLink />
            </View>
          ) : null
        }
        ListEmptyComponent={
          <T variant="caption" style={[column, styles.status]}>
            {highlights.length === 0 ? 'Tap any sentence while reading to highlight it.' : 'No highlights match.'}
          </T>
        }
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      />
    );
  } else if (segment === 'phases') {
    const q = query.trim().toLowerCase();
    // Filtering keeps the texts that match, and the phases that still have some.
    const shown = checklist(phases, books, ticks)
      .map((p) => ({
        ...p,
        items: q ? p.items.filter((i) => `${i.label} ${i.note ?? ''}`.toLowerCase().includes(q)) : p.items,
      }))
      .filter((p) => p.items.length > 0);
    list = (
      <FlashList
        data={shown}
        keyExtractor={(p) => p.phase.id}
        renderItem={({ item }) => (
          <View style={column}>
            <PhaseBlock phase={item.phase} items={item.items} />
          </View>
        )}
        ListHeaderComponent={
          <T variant="caption" style={[column, styles.status]}>
            The six phases of the formation curriculum. Texts in your library tick themselves once read.
          </T>
        }
        ListEmptyComponent={
          <T variant="caption" style={[column, styles.status]}>
            No texts match.
          </T>
        }
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      />
    );
  } else {
    const shown = filterBookmarks(bookmarks, query);
    list = (
      <FlashList
        data={shown}
        keyExtractor={(m) => String(m.id)}
        renderItem={({ item }) => (
          <View style={column}>
            <BookmarkRow bookmark={item} />
          </View>
        )}
        ListEmptyComponent={
          <T variant="caption" style={[column, styles.status]}>
            {bookmarks.length === 0 ? 'Tap a sentence while reading, then choose Bookmark.' : 'No bookmarks match.'}
          </T>
        }
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      />
    );
  }

  return (
    <Paper>
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <View style={column}>
          <T variant="title">Library</T>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={PLACEHOLDER[segment]}
            placeholderTextColor={colors.inkSoft}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel={PLACEHOLDER[segment].replace('…', '')}
            style={[
              styles.search,
              { color: colors.ink, borderColor: colors.hairline, backgroundColor: colors.parchment2 },
            ]}
          />
          <Segments
            value={segment}
            onChange={chooseSegment}
            options={[
              { value: 'books', label: 'Books' },
              { value: 'highlights', label: 'Highlights', count: highlights.length },
              { value: 'bookmarks', label: 'Bookmarks', count: bookmarks.length },
              { value: 'phases', label: 'Phases' },
            ]}
          />
        </View>
      </View>

      <SwipePager
        pageKey={segment}
        hasPrev={ORDER.indexOf(segment) > 0}
        hasNext={ORDER.indexOf(segment) < ORDER.length - 1}
        onPrev={() => chooseSegment(ORDER[ORDER.indexOf(segment) - 1])}
        onNext={() => chooseSegment(ORDER[ORDER.indexOf(segment) + 1])}>
        {list}
      </SwipePager>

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
    </Paper>
  );
}

const styles = StyleSheet.create({
  header: { paddingBottom: 4 },
  column: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 20 },
  search: {
    marginTop: 14,
    marginBottom: 6,
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.ui,
    fontSize: 15,
  },
  content: { paddingTop: 14, paddingBottom: 32 },
  status: { paddingVertical: 8 },
  lift: { borderRadius: 6 },
  hint: { textAlign: 'center', marginTop: 12 },
});
