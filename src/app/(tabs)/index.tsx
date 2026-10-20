import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { getBook, getCurrentBookId } from '@/books/books';
import { homeHighlights } from '@/books/highlights';
import { Button } from '@/components/controls';
import { ChiRho } from '@/components/icons';
import { Screen } from '@/components/screen';
import { T } from '@/components/text';
import { HeroCard } from '@/home/hero-card';
import { quoteOfTheDay, quotePool } from '@/home/quotes';
import { dayKey, fromDayKey } from '@/lib/dates';
import { useLastRead } from '@/reading/positions';
import { currentStreak, progressFraction, readingStats } from '@/reading/progress';
import { useQuery } from '@/state/data';
import { useSettings } from '@/state/settings';
import { useTheme } from '@/theme/theme';

const fmt = new Intl.NumberFormat();
const dateFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export default function HomeScreen() {
  const { colors } = useTheme();
  const { goalMinutes, restDays } = useSettings();
  const { book, streak, stats, quote, day } = useQuery(() => {
    const id = getCurrentBookId();
    const current = id ? getBook(id) : null;
    return {
      book: current,
      streak: currentStreak(restDays),
      stats: readingStats(current, goalMinutes, restDays),
      quote: quoteOfTheDay(quotePool(homeHighlights())),
      // Re-read at midnight (the day rollover bumps data), so the art changes with the day.
      day: dayKey(),
    };
  });

  const lastRead = useLastRead();
  const resumable = useQuery(() => (lastRead && getBook(lastRead.bookId) ? lastRead : null));
  const pct = book ? Math.floor(progressFraction(book) * 100) : 0;
  const statLine = [
    `${fmt.format(stats.totalWords)} words read`,
    `${fmt.format(Math.round(stats.pace))} words a day`,
    stats.finish ? `finish by ${dateFmt.format(fromDayKey(stats.finish))}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Screen>
      <View style={[styles.header, { borderBottomColor: colors.hairline }]}>
        <T variant="italic" numberOfLines={1} style={styles.headerTitle}>
          {book?.title ?? 'Formation Reader'}
        </T>
        <T variant="caption" color="rubric">
          {streak === 1 ? '1 day' : `${streak} days`}
        </T>
      </View>

      <View style={styles.center}>
        <ChiRho color={colors.gilt} size={96} />
      </View>

      <HeroCard quote={quote} day={day} />

      <View style={styles.stats}>
        <Stat value={String(streak)} label="day streak" />
        <Stat value={`${pct}%`} label={book ? `of ${book.title}` : 'no book'} />
        <Stat value={String(goalMinutes)} label="minutes a day" />
      </View>

      <Button label="Continue today's reading" onPress={() => router.navigate('/today')} />
      {resumable && (
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/reader/[bookId]',
              params: { bookId: resumable.bookId, para: String(resumable.para) },
            })
          }
          accessibilityRole="link"
          style={styles.resume}>
          <T variant="italic" color="rubric" style={styles.centerText}>
            Pick Up Where You Left Off
          </T>
        </Pressable>
      )}

      <T variant="caption" style={styles.statLine}>
        {statLine}
      </T>
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.stat, { backgroundColor: colors.parchment2, borderColor: colors.hairline }]}
      accessible
      accessibilityLabel={`${value} ${label}`}>
      <T variant="title" color="rubric">
        {value}
      </T>
      <T variant="caption" numberOfLines={2} style={styles.statLabel}>
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { flex: 1 },
  center: { alignItems: 'center', marginVertical: 24 },
  stats: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  stat: { flex: 1, alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingVertical: 12 },
  // Full width with centred text: Android under-measures italic text, so a
  // shrink-wrapped link would break its last word onto a second line.
  resume: { alignSelf: 'stretch', paddingVertical: 12 },
  centerText: { textAlign: 'center' },
  statLabel: { textAlign: 'center', paddingHorizontal: 6 },
  statLine: { textAlign: 'center', marginTop: 16 },
});
