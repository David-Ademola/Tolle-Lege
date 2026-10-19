import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { getBook, getCurrentBookId, listBooks, setCurrentBook } from '@/books/books';
import { Button, Choices } from '@/components/controls';
import { Screen } from '@/components/screen';
import { SectionHeading, T } from '@/components/text';
import { ChunkView } from '@/reader/chunk-view';
import { markComplete, progressFraction, todayChunk } from '@/reading/progress';
import { useQuery } from '@/state/data';
import { GOAL_CHOICES, updateSettings, useSettings } from '@/state/settings';
import { WORDS_PER_MINUTE } from '@/text/words';
import { useTheme } from '@/theme/theme';

export default function TodayScreen() {
  const { goalMinutes } = useSettings();
  const { colors } = useTheme();

  const { books, book, chunk } = useQuery(() => {
    const id = getCurrentBookId();
    const current = id ? getBook(id) : null;
    return {
      books: listBooks(),
      book: current,
      chunk: current ? todayChunk(current, goalMinutes) : null,
    };
  });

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

  return (
    <Screen>
      {books.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {books.map((b) => {
            const on = b.id === book.id;
            return (
              <Pressable
                key={b.id}
                onPress={() => setCurrentBook(b.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={[styles.chip, { borderColor: on ? colors.rubric : colors.hairline, backgroundColor: on ? colors.rose : 'transparent' }]}>
                <T color={on ? 'rubric' : 'ink'} numberOfLines={1}>
                  {b.title}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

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
          <ChunkView book={book} segments={chunk.segments} />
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { marginTop: 12 },
  chips: { gap: 8, paddingBottom: 16 },
  chip: { borderWidth: 1, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 6, maxWidth: 220 },
  track: { height: 3, borderRadius: 2, marginTop: 14, marginBottom: 6, overflow: 'hidden' },
  fill: { height: 3 },
  reading: { marginTop: 24, marginBottom: 16 },
  center: { textAlign: 'center', marginVertical: 8 },
  gapTop: { marginTop: 10 },
});
