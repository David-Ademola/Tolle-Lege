import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import type { Quote } from '@/data/quotes';
import { fromDayKey, type DayKey } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { fonts, palettes } from '@/theme/tokens';

/** The cleared artwork set, one shown per day. */
const HERO_IMAGES = [
  require('@/assets/images/hero/hero-01.jpg'),
  require('@/assets/images/hero/hero-02.jpg'),
  require('@/assets/images/hero/hero-03.jpg'),
  require('@/assets/images/hero/hero-04.jpg'),
  require('@/assets/images/hero/hero-05.jpg'),
  require('@/assets/images/hero/hero-06.jpg'),
  require('@/assets/images/hero/hero-07.jpg'),
  require('@/assets/images/hero/hero-08.jpg'),
  require('@/assets/images/hero/hero-09.jpg'),
  require('@/assets/images/hero/hero-10.jpg'),
  require('@/assets/images/hero/hero-11.jpg'),
  require('@/assets/images/hero/hero-12.jpg'),
  require('@/assets/images/hero/hero-13.jpg'),
  require('@/assets/images/hero/hero-14.jpg'),
  require('@/assets/images/hero/hero-15.jpg'),
  require('@/assets/images/hero/hero-16.jpg'),
  require('@/assets/images/hero/hero-17.jpg'),
  require('@/assets/images/hero/hero-18.jpg'),
  require('@/assets/images/hero/hero-19.jpg'),
  require('@/assets/images/hero/hero-20.jpg'),
  require('@/assets/images/hero/hero-21.jpg'),
  require('@/assets/images/hero/hero-22.jpg'),
  require('@/assets/images/hero/hero-23.jpg'),
  require('@/assets/images/hero/hero-24.jpg'),
  require('@/assets/images/hero/hero-25.jpg'),
  require('@/assets/images/hero/hero-26.jpg'),
  require('@/assets/images/hero/hero-27.jpg'),
  require('@/assets/images/hero/hero-28.jpg'),
  require('@/assets/images/hero/hero-29.jpg'),
];

/**
 * The picture for a day: each day the next in turn, counting days
 * continuously so the cycle carries on across New Year.
 */
export function heroIndexFor(day: DayKey): number {
  const days = Math.round(fromDayKey(day).getTime() / 86_400_000);
  return ((days % HERO_IMAGES.length) + HERO_IMAGES.length) % HERO_IMAGES.length;
}

/** Quote text over the dark scrim, whichever the theme. */
const QUOTE_INK = palettes.light.parchment;
const SOURCE_GILT = palettes.dark.gilt;

/** Smaller type for longer quotes (highlights can run to 400 characters). */
function quoteSize(text: string): number {
  if (text.length < 110) return 21;
  if (text.length < 220) return 18;
  return 16;
}

/**
 * The quote of the day over sepia-toned artwork, darkened so the words stay
 * legible, in a gilt frame.
 */
export function HeroCard({ quote, day }: { quote: Quote; day: DayKey }) {
  const { colors } = useTheme();
  const size = quoteSize(quote.text);
  return (
    <View
      style={[styles.card, { borderColor: colors.gilt, backgroundColor: palettes.dark.parchment }]}
      accessible
      accessibilityRole="summary"
      accessibilityLabel={`Quote of the day: ${quote.text} ${quote.source}`}>
      {/* Sepia where the device supports filters (Android 12+); the warm scrim tints it everywhere. */}
      <View style={[StyleSheet.absoluteFill, styles.sepia]}>
        <Image source={HERO_IMAGES[heroIndexFor(day)]} contentFit="cover" style={StyleSheet.absoluteFill} />
      </View>
      <View style={[StyleSheet.absoluteFill, styles.scrim]} />
      <Text style={[styles.quote, { fontSize: size, lineHeight: size * 1.45 }]}>{quote.text}</Text>
      <Text style={styles.source}>{quote.source}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 6,
    overflow: 'hidden',
    minHeight: 210,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 26,
    marginBottom: 20,
  },
  sepia: { filter: [{ sepia: 0.85 }] },
  scrim: { backgroundColor: 'rgba(28,18,8,0.58)' },
  quote: {
    fontFamily: fonts.display,
    fontStyle: 'italic',
    color: QUOTE_INK,
    textAlign: 'center',
  },
  source: {
    fontFamily: fonts.ui,
    fontSize: 13,
    lineHeight: 19,
    color: SOURCE_GILT,
    textAlign: 'center',
    marginTop: 12,
  },
});
