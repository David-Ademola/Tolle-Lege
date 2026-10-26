import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getBook, getCurrentBookId, listBooks, setCurrentBook } from '@/books/books';
import { Button, Choices } from '@/components/controls';
import { Paper, Screen } from '@/components/screen';
import { SwipePager } from '@/components/swipe-pager';
import { useHideOnScroll } from '@/components/use-hide-on-scroll';
import { SectionHeading, T } from '@/components/text';
import { ChunkView } from '@/reader/chunk-view';
import { SelectionSheet, SHEET_SPACE } from '@/reader/selection-sheet';
import { InteractionProvider, useReadingSelection } from '@/reader/selection';
import { markComplete, progressFraction, todayChunk } from '@/reading/progress';
import { saveTodayScroll, todayScrollFor } from '@/reading/today-scroll';
import { useQuery } from '@/state/data';
import { GOAL_CHOICES, updateSettings, useSettings } from '@/state/settings';
import { WORDS_PER_MINUTE } from '@/text/words';
import { useTheme } from '@/theme/theme';

/** Save the scroll position this long after scrolling stops. */
const SAVE_DELAY_MS = 400;
/** After a programmatic jump (switching books), don't treat the jump as reading. */
const JUMP_GRACE_MS = 600;
/** Floating book chips: pill height, and the gap above them below the status bar. */
const CHIP_HEIGHT = 36;
const CHIP_TOP = 8;

export default function TodayScreen() {
  const { goalMinutes } = useSettings();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const lastY = useRef(0);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Position to restore once the newly shown book's text has laid out. */
  const pending = useRef<{ bookId: string; y: number } | null>(null);

  // The book chips slide away while reading on and come back on scrolling up.
  const chips = useHideOnScroll({ fade: true });
  const chipStrip = useRef<ScrollViewInstance>(null);
  /** Left edge of each book's chip, to keep the current one in view. */
  const chipX = useRef(new Map<string, number>());

  const { books, book, chunk } = useQuery(() => {
    const id = getCurrentBookId();
    const current = id ? getBook(id) : null;
    return {
      books: listBooks(),
      book: current,
      chunk: current ? todayChunk(current, goalMinutes) : null,
    };
  });

  useEffect(() => {
    // Past the status bar, the pill and its shadow.
    chips.setTravel(insets.top + CHIP_TOP + CHIP_HEIGHT + 16);
  }, [insets.top, chips]);

  const bookId = book?.id ?? '';
  const selection = useReadingSelection(bookId);

  // Each book keeps its own place on this page: restore it when the book is
  // shown, and save the place we're leaving when switching away.
  useEffect(() => {
    if (!bookId) return;
    const y = todayScrollFor(bookId);
    pending.current = { bookId, y };
    chips.quiet(JUMP_GRACE_MS);
    chips.show();
    const left = chipX.current.get(bookId);
    if (left !== undefined) chipStrip.current?.scrollTo({ x: Math.max(0, left - 24), animated: true });
    scroll.current?.scrollTo({ y, animated: false });
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTodayScroll(bookId, lastY.current);
    };
  }, [bookId, chips]);

  if (!book) {
    return (
      <Screen>
        <T variant="title">Today</T>
        <T variant="italic" style={styles.gap}>
          Add a book in the Library to begin.
        </T>
      </Screen>
    );
  }

  const fraction = progressFraction(book);
  const pct = Math.floor(fraction * 100);
  const caption = book.position === 0 ? 'Beginning' : fraction >= 1 ? 'Complete' : `${pct}% through`;
  const minutes = chunk ? Math.max(1, Math.round((chunk.endWord - chunk.startWord) / WORDS_PER_MINUTE)) : 0;

  const showChips = books.length > 1;
  const index = books.findIndex((b) => b.id === book.id);

  return (
    <Paper>
      {showChips && (
        <Animated.View style={[styles.chipBar, { top: insets.top + CHIP_TOP }, chips.style]}>
          <ScrollView
            ref={chipStrip}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}>
            {books.map((b) => {
              const on = b.id === book.id;
              return (
                <Pressable
                  key={b.id}
                  onPress={() => setCurrentBook(b.id)}
                  onLayout={(e) => chipX.current.set(b.id, e.nativeEvent.layout.x)}
                  hitSlop={{ top: 4, bottom: 4 }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={[
                    styles.chip,
                    {
                      borderColor: on ? colors.rubric : colors.hairline,
                      backgroundColor: on ? colors.rose : colors.parchment2,
                    },
                  ]}>
                  <T color={on ? 'rubric' : 'ink'} numberOfLines={1} style={styles.chipLabel}>
                    {b.title}
                  </T>
                </Pressable>
              );
            })}
          </ScrollView>
        </Animated.View>
      )}

      <SwipePager
        pageKey={book.id}
        hasPrev={index > 0}
        hasNext={index < books.length - 1}
        onPrev={() => setCurrentBook(books[index - 1].id)}
        onNext={() => setCurrentBook(books[index + 1].id)}>
        <ScrollView
          ref={scroll}
          scrollEventThrottle={100}
          onScroll={(e) => {
            const y = e.nativeEvent.contentOffset.y;
            lastY.current = y;
            if (pending.current) return;
            chips.onScroll(y, CHIP_HEIGHT);
            if (saveTimer.current) clearTimeout(saveTimer.current);
            saveTimer.current = setTimeout(() => saveTodayScroll(bookId, y), SAVE_DELAY_MS);
          }}
          onContentSizeChange={(_, height) => {
            const p = pending.current;
            if (p?.bookId !== bookId || height < p.y) return;
            chips.quiet(JUMP_GRACE_MS);
            scroll.current?.scrollTo({ y: p.y, animated: false });
            pending.current = null;
          }}
          contentContainerStyle={{
            paddingTop: showChips ? insets.top + CHIP_TOP + CHIP_HEIGHT : 0,
            paddingBottom: 32 + (selection.selected.length ? SHEET_SPACE : 0),
          }}>
          <View style={[styles.column, { paddingTop: showChips ? 20 : insets.top + 16 }]}>
            <T variant="title">{book.title}</T>
            {book.author && <T variant="caption">{book.author}</T>}

            <View
              style={[styles.track, { backgroundColor: colors.rose }]}
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: 100, now: pct }}>
              <View style={[styles.fill, { backgroundColor: colors.rubric, width: `${fraction * 100}%` }]} />
            </View>
            <T variant="caption">{caption}</T>

            <View style={styles.reading}>
              {chunk ? (
                <InteractionProvider value={selection.interaction}>
                  <ChunkView book={book} segments={chunk.segments} />
                </InteractionProvider>
              ) : (
                <T variant="italic">You have finished {book.title}. Deo gratias.</T>
              )}
            </View>

            {chunk && !chunk.done && (
              <Button label={`Mark today's reading complete (~${minutes} min)`} onPress={() => markComplete(book.id)} />
            )}
            {chunk?.done && (
              <T variant="italic" color="gilt" style={styles.center}>
                Today&apos;s reading is complete.
              </T>
            )}
            <View style={styles.gapTop}>
              <Button
                label="Open full text"
                variant="outline"
                onPress={() =>
                  router.push({
                    pathname: '/reader/[bookId]',
                    params: { bookId: book.id, para: String(chunk?.segments[0]?.para.idx ?? book.paragraphCount - 1) },
                  })
                }
              />
            </View>

            <SectionHeading>Daily goal</SectionHeading>
            <Choices
              label="Daily goal"
              options={GOAL_CHOICES.map((m) => ({ value: m, label: `${m} min` }))}
              value={goalMinutes}
              onChange={(m) => updateSettings({ goalMinutes: m })}
            />
          </View>
        </ScrollView>
      </SwipePager>

      {selection.selected.length > 0 && (
        <SelectionSheet
          bookId={book.id}
          selected={selection.selected}
          highlights={selection.highlights}
          bottomInset={0}
          onClose={selection.clear}
        />
      )}
    </Paper>
  );
}

const styles = StyleSheet.create({
  gap: { marginTop: 12 },
  chipBar: { position: 'absolute', left: 0, right: 0, zIndex: 1 },
  // Vertical padding leaves room for the pills' shadows.
  chips: { gap: 8, paddingHorizontal: 16, paddingVertical: 6 },
  // At least the pill height; taller with large system text rather than clipping it.
  chip: {
    minHeight: CHIP_HEIGHT,
    paddingVertical: 4,
    maxWidth: 240,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: CHIP_HEIGHT / 2,
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  // No font padding and a tight line height, so the label sits in the middle of the pill.
  chipLabel: { fontSize: 15, lineHeight: 18, includeFontPadding: false, textAlignVertical: 'center' },
  column: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 20 },
  track: { height: 3, borderRadius: 2, marginTop: 14, marginBottom: 6, overflow: 'hidden' },
  fill: { height: 3 },
  reading: { marginTop: 24, marginBottom: 16 },
  center: { textAlign: 'center', marginVertical: 8 },
  gapTop: { marginTop: 10 },
});
