import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { listHighlights, type Highlight } from '@/books/highlights';
import { Button } from '@/components/controls';
import { Screen } from '@/components/screen';
import { T } from '@/components/text';
import { again, gotIt, promptFor, shuffled } from '@/reading/flashcards';
import { useSettings } from '@/state/settings';
import { useTheme } from '@/theme/theme';
import { fonts, highlightColors } from '@/theme/tokens';

export default function FlashcardsScreen() {
  const { colors } = useTheme();
  const { highlightLabels, textSize } = useSettings();
  const [deck, setDeck] = useState<Highlight[]>(() => shuffled(listHighlights()));
  const [total, setTotal] = useState(deck.length);
  const [revealed, setRevealed] = useState(false);
  const card = deck[0];

  const next = (d: Highlight[]) => {
    setDeck(d);
    setRevealed(false);
  };
  const restart = () => {
    const fresh = shuffled(listHighlights());
    setTotal(fresh.length);
    next(fresh);
  };

  const bookText = {
    fontFamily: fonts.book,
    fontSize: textSize * 17,
    lineHeight: textSize * 17 * 1.6,
    color: colors.ink,
  };

  return (
    <Screen>
      <View style={styles.top}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={{ top: 10, bottom: 10, left: 18, right: 18 }}
          accessibilityRole="button"
          accessibilityLabel="Back">
          <T variant="title" color="rubric">
            ‹
          </T>
        </Pressable>
        <T variant="title" style={styles.flex}>
          Flashcards
        </T>
        {card && <T variant="caption">{`${total - deck.length + 1} of ${total}`}</T>}
      </View>

      {!card ? (
        <View style={styles.done}>
          <T variant="italic">
            {total ? 'All cards studied. Deo gratias.' : 'Highlight a few sentences to make cards.'}
          </T>
          {total > 0 && <Button label="Study again" onPress={restart} />}
        </View>
      ) : (
        <>
          <View style={[styles.card, { backgroundColor: colors.parchment2, borderColor: colors.gilt }]}>
            <T style={bookText}>{revealed ? card.text : promptFor(card.text)}</T>
            {revealed && (
              <View style={[styles.meta, { borderTopColor: colors.hairline }]}>
                <T variant="caption" color="gilt">
                  {card.bookTitle} · {highlightLabels[card.color] ?? highlightColors[card.color]?.name}
                </T>
                {card.note ? <T variant="italic">{card.note}</T> : null}
              </View>
            )}
          </View>
          {revealed ? (
            <View style={styles.row}>
              <View style={styles.flex}>
                <Button label="Again" variant="outline" onPress={() => next(again(deck))} />
              </View>
              <View style={styles.flex}>
                <Button label="Got it" onPress={() => next(gotIt(deck))} />
              </View>
            </View>
          ) : (
            <Button label="Reveal" onPress={() => setRevealed(true)} />
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  flex: { flex: 1 },
  card: { borderWidth: 1, borderRadius: 6, padding: 20, marginBottom: 20, minHeight: 200 },
  meta: { marginTop: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, gap: 6 },
  row: { flexDirection: 'row', gap: 10 },
  done: { gap: 16, marginTop: 24 },
});
