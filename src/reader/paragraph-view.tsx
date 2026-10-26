import { useMemo, type ReactNode } from 'react';
import { Dimensions, StyleSheet, Text, View, type AccessibilityActionEvent, type TextStyle } from 'react-native';

import type { Section } from '@/books/books';
import { highlightSpan } from '@/books/highlights';
import type { ParaRow } from '@/reading/chunk';
import { spanInPara } from '@/reading/spans';
import { DropCapParagraph } from '@/reader/drop-cap-paragraph';
import type { ReadingStyle } from '@/reader/reading-style';
import { useScriptureCard } from '@/reader/scripture-card';
import { sentenceKey, useInteraction } from '@/reader/selection';
import { findScriptureRefs } from '@/scripture/refs';
import { rangeAt, sentenceRanges } from '@/text/sentences';
import { fonts, highlightColors } from '@/theme/tokens';

/** Faint rubric wash behind a selected sentence. */
const SELECTED_TINT = 'rgba(124,46,34,0.10)';

export type MarkKind = 'find' | 'find-current';
/** A styled span, in character offsets of the paragraph's full text. */
export type Mark = { start: number; end: number; kind: MarkKind };

/**
 * One paragraph of book text, shared by Today and the full-text reader:
 * the section's chapter heading and § label when the paragraph opens a
 * section, an optional drop cap, and marked spans. Scripture references
 * show in gilt and open a Douay-Rheims card instead of selecting.
 */
export function ParagraphView({
  para,
  section,
  hasArticles,
  style,
  start = 0,
  end = para.text.length,
  dropCap = false,
  marks = [],
  outlined = false,
}: {
  para: ParaRow;
  section: Section | undefined;
  hasArticles: boolean;
  style: ReadingStyle;
  /** Show only text[start, end) of the paragraph. */
  start?: number;
  end?: number;
  dropCap?: boolean;
  marks?: Mark[];
  /** Briefly outline the paragraph after jumping to it. */
  outlined?: boolean;
}) {
  const { colors, fontSize, lineHeight } = style;
  const opensSection = para.paraIdx === 0 && start === 0;
  const raw = para.text.slice(start, end);
  const offset = start + (raw.length - raw.trimStart().length);
  const text = raw.trim();

  const interaction = useInteraction();
  const showCard = useScriptureCard();
  const sentences = useMemo(() => sentenceRanges(para.text), [para.text]);
  const refs = useMemo(() => (showCard ? findScriptureRefs(para.text) : []), [showCard, para.text]);
  const highlights = useMemo(
    () =>
      (interaction?.highlightsByPara.get(para.idx) ?? [])
        .map((h) => ({ color: h.color, range: spanInPara(highlightSpan(h), para.idx, para.text.length) }))
        .filter((h): h is { color: number; range: { start: number; end: number } } => h.range !== null),
    [interaction, para.idx, para.text.length],
  );

  // Screen readers can't tap a sentence, so the paragraph offers the same
  // things as actions: select it (opening the highlight sheet), and open
  // each Scripture reference in view.
  const textEnd = offset + text.length;
  const shownSentences = sentences.filter((r) => r.start < textEnd && r.end > offset);
  const shownRefs = refs.filter((r) => r.start >= offset && r.end <= textEnd);
  const allSelected =
    !!interaction &&
    shownSentences.length > 0 &&
    shownSentences.every((r) => interaction.selectedKeys.has(sentenceKey(para.idx, r.start)));
  const a11yActions = [
    ...(interaction && shownSentences.length > 0
      ? [{ name: 'select', label: allSelected ? 'Deselect this paragraph' : 'Select this paragraph' }]
      : []),
    ...shownRefs.map((r, i) => ({ name: `ref-${i}`, label: `Open ${para.text.slice(r.start, r.end)}` })),
  ];
  const onA11yAction = (e: AccessibilityActionEvent) => {
    const name = e.nativeEvent.actionName;
    if (name === 'select' && interaction) {
      for (const r of shownSentences) {
        if (interaction.selectedKeys.has(sentenceKey(para.idx, r.start)) !== allSelected) continue;
        interaction.toggle({
          para: para.idx,
          sectionIdx: para.sectionIdx,
          paraIdx: para.paraIdx,
          start: r.start,
          end: r.end,
          text: para.text.slice(r.start, r.end).trim(),
        });
      }
    } else if (name.startsWith('ref-') && showCard) {
      const { width, height } = Dimensions.get('window');
      showCard(shownRefs[Number(name.slice(4))], { x: width / 2, y: height / 2 });
    }
  };

  const markStyle = (kind: MarkKind): TextStyle =>
    kind === 'find-current'
      ? { backgroundColor: colors.rose, color: colors.rubric, textDecorationLine: 'underline' }
      : { backgroundColor: 'rgba(201,160,60,0.32)' };

  /**
   * text[a, b) (offsets relative to `text`) as spans: one tappable span per
   * piece of a sentence, coloured by highlights, selection and find marks.
   */
  const renderRange = (a: number, b: number): ReactNode => {
    if (!interaction && marks.length === 0 && refs.length === 0) return text.slice(a, b);
    // Everything below works in offsets of the full paragraph text.
    const from = a + offset;
    const to = b + offset;
    const cuts = new Set([from, to]);
    const add = (x: number) => x > from && x < to && cuts.add(x);
    if (interaction) sentences.forEach((r) => (add(r.start), add(r.end)));
    highlights.forEach((h) => (add(h.range.start), add(h.range.end)));
    marks.forEach((m) => (add(m.start), add(m.end)));
    refs.forEach((r) => (add(r.start), add(r.end)));
    const points = [...cuts].sort((x, y) => x - y);

    const out: ReactNode[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const x = points[i];
      const piece = para.text.slice(x, points[i + 1]);
      const sentence = sentences[rangeAt(sentences, x)];
      const selected = !!interaction && interaction.selectedKeys.has(sentenceKey(para.idx, sentence.start));
      const hl = highlights.findLast((h) => h.range.start <= x && x < h.range.end);
      const mark = marks.find((m) => m.start <= x && x < m.end);
      const ref = refs.find((r) => r.start <= x && x < r.end);
      const style: TextStyle = {
        ...(hl && { backgroundColor: highlightColors[hl.color]?.wash }),
        ...(selected && { textDecorationLine: 'underline', ...(!hl && { backgroundColor: SELECTED_TINT }) }),
        ...(ref && { color: colors.gilt }),
        ...(mark && markStyle(mark.kind)),
      };
      out.push(
        <Text
          key={x}
          style={style}
          accessibilityRole={ref ? 'link' : undefined}
          onPress={
            ref && showCard
              ? (e) => showCard(ref, { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })
              : interaction
                ? () =>
                    interaction.toggle({
                      para: para.idx,
                      sectionIdx: para.sectionIdx,
                      paraIdx: para.paraIdx,
                      start: sentence.start,
                      end: sentence.end,
                      text: para.text.slice(sentence.start, sentence.end).trim(),
                    })
                : undefined
          }>
          {piece}
        </Text>,
      );
    }
    return out;
  };

  return (
    <View style={[styles.wrap, { marginBottom: lineHeight * 0.5 }, outlined && { borderColor: colors.gilt }]}>
      {opensSection && section?.chapterTitle && <ChapterHeading title={section.chapterTitle} style={style} />}
      {opensSection && hasArticles && section?.articleNumber != null && (
        <Text style={[styles.article, { color: colors.gilt, fontSize: fontSize * 0.9 }]}>
          § {section.articleNumber}
        </Text>
      )}
      <View
        accessible
        accessibilityLabel={text}
        accessibilityActions={a11yActions}
        onAccessibilityAction={onA11yAction}>
        {dropCap ? (
          <DropCapParagraph text={text} style={style} renderRange={renderRange} />
        ) : (
          <Text style={{ fontFamily: fonts.book, fontSize, lineHeight, color: colors.ink, includeFontPadding: false }}>
            {renderRange(0, text.length)}
          </Text>
        )}
      </View>
    </View>
  );
}

export function ChapterHeading({ title, style, running }: { title: string; style: ReadingStyle; running?: boolean }) {
  return (
    <View style={styles.chapter} accessibilityRole="header">
      <Text
        style={[
          styles.chapterText,
          {
            color: running ? style.colors.inkSoft : style.colors.rubric,
            fontSize: style.fontSize * (running ? 0.85 : 1.15),
            lineHeight: style.fontSize * (running ? 1.3 : 1.5),
          },
        ]}>
        {title}
      </Text>
      {!running && <View style={[styles.rule, { backgroundColor: style.colors.gilt }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  // A transparent border keeps the layout identical when the outline shows.
  wrap: { borderWidth: 1, borderColor: 'transparent', borderRadius: 4, marginHorizontal: -7, paddingHorizontal: 6 },
  chapter: { alignItems: 'center', marginTop: 8, marginBottom: 14 },
  chapterText: { fontFamily: fonts.book, textAlign: 'center' },
  rule: { height: 1, width: 40, marginTop: 8, opacity: 0.7 },
  article: { fontFamily: fonts.book, marginBottom: 4 },
});
