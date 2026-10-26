import { FlashList, type FlashListRef, type ViewToken } from '@shopify/flash-list';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getBook, getSections, type Book } from '@/books/books';
import { findInBook, occurrences, ParagraphStore, paragraphAtWord } from '@/books/paragraphs';
import { Paper } from '@/components/screen';
import { T } from '@/components/text';
import { useHideOnScroll } from '@/components/use-hide-on-scroll';
import { lastReadIn, saveLastRead } from '@/reading/positions';
import { ChapterMenu } from '@/reader/chapter-menu';
import { chapterOf } from '@/reader/chunk-view';
import { FindBar } from '@/reader/find-bar';
import { ParagraphView, type Mark } from '@/reader/paragraph-view';
import { useReadingStyle } from '@/reader/reading-style';
import { SelectionSheet, SHEET_SPACE } from '@/reader/selection-sheet';
import { InteractionProvider, useReadingSelection } from '@/reader/selection';
import { useQuery } from '@/state/data';
import { useTheme } from '@/theme/theme';

/** Save the last-read place this long after scrolling stops. */
const SAVE_DELAY_MS = 500;
const FIND_DELAY_MS = 300;
const OUTLINE_MS = 1600;
/** Screen gutter on each side of the reading column. */
const GUTTER = 20;
/** Header height below the status bar before it has been measured (title row and tools). */
const HEADER_ESTIMATE = 104;
/**
 * Gap between the header and a paragraph jumped to. FlashList adds viewOffset
 * to the scroll position, so a negative offset lands the paragraph below the header.
 */
const JUMP_GAP = 8;
/** Don't treat the reader's own jumps as reading on. */
const JUMP_GRACE_MS = 600;

export default function ReaderScreen() {
  const params = useLocalSearchParams<{
    bookId: string;
    para?: string;
    q?: string;
    flash?: string;
  }>();
  const book = useQuery(() => getBook(params.bookId));
  if (!book) {
    return (
      <Paper style={styles.missing}>
        <T variant="italic">This book is no longer in your library.</T>
      </Paper>
    );
  }
  return <Reader key={book.id} book={book} para={params.para} q={params.q} flash={params.flash === '1'} />;
}

type Find = { open: boolean; query: string };
type Hits = { query: string; paras: number[] };

function Reader({ book, para, q, flash }: { book: Book; para?: string; q?: string; flash: boolean }) {
  const style = useReadingStyle();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const list = useRef<FlashListRef<number>>(null);

  const sections = useMemo(() => getSections(book.id), [book.id]);
  const store = useMemo(() => new ParagraphStore(book.id), [book.id]);
  const data = useMemo(() => Array.from({ length: book.paragraphCount }, (_, i) => i), [book.paragraphCount]);
  const last = Math.max(0, book.paragraphCount - 1);
  const todayPara = useMemo(() => paragraphAtWord(book.id, Math.min(book.position, book.wordCount - 1)), [book]);

  const [initial] = useState(() => {
    const requested = para !== undefined ? Number(para) : (lastReadIn(book.id) ?? todayPara);
    return Math.min(last, Math.max(0, Number.isFinite(requested) ? requested : 0));
  });
  const [top, setTop] = useState(initial);
  const [outlined, setOutlined] = useState<number | null>(flash ? initial : null);
  const [chaptersOpen, setChaptersOpen] = useState(false);
  const [find, setFind] = useState<Find>({ open: !!q, query: q ?? '' });
  const [hits, setHits] = useState<Hits | null>(null);
  const [cursor, setCursor] = useState(0);
  const selection = useReadingSelection(book.id);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSave = useRef<number | null>(null);

  // The header slides away while reading on and comes back on scrolling up,
  // except while Find is open.
  const chrome = useHideOnScroll();
  const [headerHeight, setHeaderHeight] = useState(insets.top + HEADER_ESTIMATE);
  useEffect(() => {
    chrome.quiet(JUMP_GRACE_MS);
  }, [chrome]);
  useEffect(() => {
    if (find.open) chrome.show();
  }, [find.open, chrome]);

  const jumpTo = (index: number, outline = false) => {
    chrome.quiet(JUMP_GRACE_MS);
    chrome.show();
    list.current?.scrollToIndex({ index, animated: false, viewPosition: 0, viewOffset: -(headerHeight + JUMP_GAP) });
    if (outline) setOutlined(index);
  };

  // Clear the brief outline after a jump.
  useEffect(() => {
    if (outlined === null) return;
    const t = setTimeout(() => setOutlined(null), OUTLINE_MS);
    return () => clearTimeout(t);
  }, [outlined]);

  // Save the last-read place when leaving, even if the delay hasn't run out.
  useEffect(
    () => () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (pendingSave.current !== null) saveLastRead(book.id, pendingSave.current);
    },
    [book.id],
  );

  const onViewable = ({ viewableItems }: { viewableItems: ViewToken<number>[] }) => {
    const first = viewableItems.filter((v) => v.isViewable && v.item != null).map((v) => v.item as number);
    if (first.length === 0) return;
    const idx = Math.min(...first);
    setTop(idx);
    pendingSave.current = idx;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveLastRead(book.id, idx);
      pendingSave.current = null;
    }, SAVE_DELAY_MS);
  };

  // Find: search the book after a pause in typing, then go to the first
  // match at or after the current place (or the paragraph we opened at).
  const query = find.open ? find.query.trim() : '';
  useEffect(() => {
    if (query.length < 3) return;
    let live = true;
    const timer = setTimeout(async () => {
      const paras = await findInBook(book.id, query);
      if (!live) return;
      setHits({ query, paras });
      const from = paras.findIndex((p) => p >= top);
      const i = from < 0 ? 0 : from;
      setCursor(i);
      if (paras.length && paras[i] !== top) jumpTo(paras[i]);
    }, FIND_DELAY_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // Re-search only when the query changes, not on every scroll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, book.id]);

  const found = query.length >= 3 && hits?.query === query ? hits.paras : null;
  const hitSet = useMemo(() => new Set(found ?? []), [found]);
  const step = (dir: 1 | -1) => {
    if (!found?.length) return;
    const next = (cursor + dir + found.length) % found.length;
    setCursor(next);
    jumpTo(found[next]);
  };

  const topRow = store.get(top);
  const chapter = topRow ? chapterOf(sections, topRow.sectionIdx) : null;
  const column = {
    width: '100%' as const,
    maxWidth: style.maxWidth + 2 * (style.sideMargin + GUTTER),
    alignSelf: 'center' as const,
    paddingHorizontal: style.sideMargin + GUTTER,
  };

  const renderItem = ({ item }: { item: number }) => {
    const row = store.get(item);
    if (!row) return null;
    const marks: Mark[] = hitSet.has(item)
      ? occurrences(row.text, query).map((o) => ({
          ...o,
          kind: found?.[cursor] === item ? 'find-current' : 'find',
        }))
      : [];
    return (
      <View style={column}>
        <ParagraphView
          para={row}
          section={sections[row.sectionIdx]}
          hasArticles={book.hasArticles}
          style={style}
          dropCap={row.paraIdx === 0}
          marks={marks}
          outlined={outlined === item}
        />
      </View>
    );
  };

  return (
    <Paper>
      <Animated.View
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          setHeaderHeight(h);
          chrome.setTravel(h + 4);
        }}
        style={[
          styles.header,
          {
            paddingTop: insets.top + 6,
            backgroundColor: colors.parchment2,
            borderBottomColor: colors.hairline,
          },
          chrome.style,
        ]}>
        <View style={styles.titleRow}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={{ top: 10, bottom: 10, left: 18, right: 18 }}
            accessibilityRole="button"
            accessibilityLabel="Back">
            <T variant="title" color="rubric">
              ‹
            </T>
          </Pressable>
          <T variant="italic" numberOfLines={1} style={styles.flex}>
            {book.title}
          </T>
        </View>
        <View style={styles.tools}>
          <Pressable
            onPress={() => setChaptersOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Chapters. Current: ${chapter ?? 'none'}`}
            style={({ pressed }) => [
              styles.pill,
              styles.flex,
              { borderColor: colors.hairline, opacity: pressed ? 0.7 : 1 },
            ]}>
            <T numberOfLines={1}>{chapter ?? 'Contents'} ▾</T>
          </Pressable>
          <HeaderButton label="Today's place" a11y="Go to today's place" onPress={() => jumpTo(todayPara, true)} />
          <HeaderButton label="Find" a11y="Find in this book" onPress={() => setFind((f) => ({ ...f, open: true }))} />
        </View>
        {find.open && (
          <FindBar
            query={find.query}
            onQuery={(text) => setFind({ open: true, query: text })}
            position={cursor}
            total={found ? found.length : null}
            searching={query.length >= 3 && !found}
            onPrev={() => step(-1)}
            onNext={() => step(1)}
            onClose={() => setFind({ open: false, query: '' })}
          />
        )}
      </Animated.View>

      <InteractionProvider value={selection.interaction}>
        <FlashList
          ref={list}
          data={data}
          renderItem={renderItem}
          keyExtractor={(i) => String(i)}
          extraData={[hitSet, cursor, outlined, style, query, selection.interaction]}
          initialScrollIndex={initial}
          initialScrollIndexParams={{ viewOffset: -(headerHeight + JUMP_GAP) }}
          onScroll={(e) => chrome.onScroll(e.nativeEvent.contentOffset.y, headerHeight, find.open)}
          scrollEventThrottle={32}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{
            itemVisiblePercentThreshold: 20,
            minimumViewTime: 0,
          }}
          contentContainerStyle={{
            paddingTop: headerHeight + 20,
            paddingBottom: insets.bottom + 48 + (selection.selected.length ? SHEET_SPACE : 0),
          }}
          keyboardShouldPersistTaps="handled"
        />
      </InteractionProvider>

      {selection.selected.length > 0 && (
        <SelectionSheet
          bookId={book.id}
          selected={selection.selected}
          highlights={selection.highlights}
          bottomInset={insets.bottom}
          onClose={selection.clear}
        />
      )}

      <ChapterMenu
        visible={chaptersOpen}
        sections={sections}
        currentSection={topRow?.sectionIdx ?? 0}
        onClose={() => setChaptersOpen(false)}
        onPick={(s) => {
          setChaptersOpen(false);
          jumpTo(s.firstPara);
        }}
      />
    </Paper>
  );
}

function HeaderButton({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => [styles.pill, { borderColor: colors.hairline, opacity: pressed ? 0.7 : 1 }]}>
      <T color="rubric">{label}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  missing: { alignItems: 'center', justifyContent: 'center' },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1,
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tools: { flexDirection: 'row', gap: 8, marginTop: 8 },
  pill: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 36,
    justifyContent: 'center',
  },
  flex: { flex: 1 },
});
