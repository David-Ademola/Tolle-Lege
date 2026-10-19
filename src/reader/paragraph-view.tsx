import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Section } from '@/books/books';
import type { ParaRow } from '@/reading/chunk';
import { DropCapParagraph } from '@/reader/drop-cap-paragraph';
import type { ReadingStyle } from '@/reader/reading-style';
import { fonts } from '@/theme/tokens';

export type MarkKind = 'find' | 'find-current';
/** A styled span, in character offsets of the paragraph's full text. */
export type Mark = { start: number; end: number; kind: MarkKind };

/**
 * One paragraph of book text, shared by Today and the full-text reader:
 * the section's chapter heading and § label when the paragraph opens a
 * section, an optional drop cap, and marked spans.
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

  const markStyle = (kind: MarkKind) =>
    kind === 'find-current'
      ? { backgroundColor: colors.rose, color: colors.rubric, textDecorationLine: 'underline' as const }
      : { backgroundColor: 'rgba(201,160,60,0.32)' };

  /** text[a, b) with marks applied; offsets are relative to `text`. */
  const renderRange = (a: number, b: number): ReactNode => {
    const local = marks
      .map((m) => ({ ...m, start: Math.max(a, m.start - offset), end: Math.min(b, m.end - offset) }))
      .filter((m) => m.start < m.end)
      .sort((x, y) => x.start - y.start);
    if (local.length === 0) return text.slice(a, b);
    const out: ReactNode[] = [];
    let at = a;
    for (const m of local) {
      if (m.start < at) continue;
      if (m.start > at) out.push(text.slice(at, m.start));
      out.push(
        <Text key={m.start} style={markStyle(m.kind)}>
          {text.slice(m.start, m.end)}
        </Text>,
      );
      at = m.end;
    }
    if (at < b) out.push(text.slice(at, b));
    return out;
  };

  return (
    <View style={[styles.wrap, { marginBottom: lineHeight * 0.5 }, outlined && { borderColor: colors.gilt }]}>
      {opensSection && section?.chapterTitle && <ChapterHeading title={section.chapterTitle} style={style} />}
      {opensSection && hasArticles && section?.articleNumber != null && (
        <Text style={[styles.article, { color: colors.gilt, fontSize: fontSize * 0.9 }]}>§ {section.articleNumber}</Text>
      )}
      {dropCap ? (
        <DropCapParagraph text={text} style={style} renderRange={renderRange} />
      ) : (
        <Text style={{ fontFamily: fonts.book, fontSize, lineHeight, color: colors.ink, includeFontPadding: false }}>
          {renderRange(0, text.length)}
        </Text>
      )}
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
