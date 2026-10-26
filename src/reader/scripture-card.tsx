import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReadingStyle } from '@/reader/reading-style';
import { bibleDb } from '@/scripture/bible-db';
import { lookupPassages, superscript, type Passage } from '@/scripture/passage';
import type { ScriptureRef } from '@/scripture/refs';
import { fonts } from '@/theme/tokens';

/** Where the reference was tapped, in screen coordinates. */
export type Anchor = { x: number; y: number };
type ShowCard = (ref: ScriptureRef, anchor: Anchor) => void;

const MARGIN = 12;
const MAX_WIDTH = 440;
const NOT_FOUND = 'Not found under Douay-Rheims numbering.';

const ScriptureCardContext = createContext<ShowCard | null>(null);

/** Opens the Douay-Rheims card for a tapped reference; null outside the provider. */
export function useScriptureCard(): ShowCard | null {
  return useContext(ScriptureCardContext);
}

type CardState = { ref: ScriptureRef; anchor: Anchor; passages: Passage[] | 'error' | null };

/** Hosts the one floating Scripture card for every reading view. */
export function ScriptureCardProvider({ children }: { children: ReactNode }) {
  const [card, setCard] = useState<CardState | null>(null);

  const show = useMemo<ShowCard>(
    () => (ref, anchor) => {
      setCard({ ref, anchor, passages: null });
      // Only fill in the card if it is still the one showing.
      const settle = (passages: CardState['passages']) =>
        setCard((c) => (c?.ref === ref && c.anchor === anchor ? { ...c, passages } : c));
      bibleDb().then(
        (db) => settle(lookupPassages(db, ref)),
        () => settle('error'),
      );
    },
    [],
  );

  return (
    <ScriptureCardContext.Provider value={show}>
      {children}
      {card && <ScriptureCard card={card} onDismiss={() => setCard(null)} />}
    </ScriptureCardContext.Provider>
  );
}

/**
 * The card floats above the tapped word, or below it when there is no room,
 * clamped to the screen. It covers the screen with a transparent layer so
 * that the next tap anywhere dismisses it and does nothing else.
 */
function ScriptureCard({ card, onDismiss }: { card: CardState; onDismiss: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { fontSize, colors } = useReadingStyle();
  const [cardHeight, setCardHeight] = useState<number | null>(null);

  const { anchor, passages } = card;
  const cardWidth = Math.min(width - 2 * MARGIN, MAX_WIDTH);
  const left = Math.min(Math.max(anchor.x - cardWidth / 2, MARGIN), width - MARGIN - cardWidth);
  const minTop = insets.top + MARGIN;
  const maxBottom = height - insets.bottom - MARGIN;
  // The touch lands mid-line; keep clear of the rest of the tapped line.
  const gap = fontSize * 1.2;

  let top = minTop;
  if (cardHeight !== null) {
    top = anchor.y - gap - cardHeight;
    if (top < minTop) top = anchor.y + gap;
    if (top + cardHeight > maxBottom) top = maxBottom - cardHeight;
    top = Math.max(top, minTop);
  }

  const size = fontSize * 0.95;
  const body = { fontFamily: fonts.book, fontSize: size, lineHeight: size * 1.6, color: colors.ink };

  return (
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onDismiss}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onDismiss} accessibilityLabel="Close Scripture card" />
      {passages !== null && (
        // The card closes on a tap too: a tap anywhere dismisses. Screen readers hear its text as one item.
        <Pressable
          onPress={onDismiss}
          accessible
          accessibilityLabel={spoken(passages)}
          accessibilityHint="Double-tap to close"
          accessibilityViewIsModal
          onLayout={(e) => setCardHeight(e.nativeEvent.layout.height)}
          style={[
            styles.card,
            {
              left,
              top,
              width: cardWidth,
              maxHeight: maxBottom - minTop,
              backgroundColor: colors.parchment,
              borderColor: colors.gilt,
              opacity: cardHeight === null ? 0 : 1,
            },
          ]}>
          {passages === 'error' ? (
            <Text style={[body, styles.note, { color: colors.inkSoft }]}>{ERROR}</Text>
          ) : (
            <ScrollView bounces={false}>
              {passages.map((passage, p) => (
                <View key={passage.title}>
                  {p > 0 && <View style={[styles.rule, { backgroundColor: colors.gilt }]} />}
                  <Text style={[styles.title, { fontSize: size, color: colors.rubric }]} accessibilityRole="header">
                    {passage.title}
                  </Text>
                  {passage.verses.length === 0 ? (
                    <Text style={[body, styles.note, { color: colors.inkSoft }]}>{NOT_FOUND}</Text>
                  ) : (
                    <Text style={body}>
                      {passage.verses.map((v, i) => (
                        <Text key={`${v.chapter}:${v.verse}`}>
                          <Text style={{ color: colors.gilt }}>{superscript(v.verse)}</Text>
                          {v.text}
                          {i < passage.verses.length - 1 ? ' ' : passage.more ? ' …' : ''}
                        </Text>
                      ))}
                    </Text>
                  )}
                </View>
              ))}
            </ScrollView>
          )}
        </Pressable>
      )}
    </Modal>
  );
}

const ERROR = 'The Scripture text could not be opened.';

/** The card read aloud: each title, then its verses with their numbers. */
function spoken(passages: Passage[] | 'error'): string {
  if (passages === 'error') return ERROR;
  return passages
    .map((p) => [p.title, ...(p.verses.length ? p.verses.map((v) => `${v.verse}. ${v.text}`) : [NOT_FOUND])].join(' '))
    .join('. ');
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  title: { fontFamily: fonts.book, marginBottom: 6 },
  rule: { height: StyleSheet.hairlineWidth * 2, width: 40, alignSelf: 'center', marginVertical: 12, opacity: 0.7 },
  note: { fontFamily: fonts.ui, fontStyle: 'italic' },
});
