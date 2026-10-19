import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { getSections, type Book, type Section } from '@/books/books';
import type { Segment } from '@/reading/chunk';
import { DropCapParagraph } from '@/reader/drop-cap-paragraph';
import { useReadingStyle, type ReadingStyle } from '@/reader/reading-style';
import { fonts } from '@/theme/tokens';

/** The chapter a section belongs to: the nearest section at or before it with a title. */
function chapterOf(sections: Section[], idx: number): string | null {
  for (let i = idx; i >= 0; i--) {
    const title = sections[i]?.chapterTitle;
    if (title) return title;
  }
  return null;
}

/** Renders a run of paragraph slices with chapter headings, § labels and a drop cap. */
export function ChunkView({ book, segments }: { book: Book; segments: Segment[] }) {
  const style = useReadingStyle();
  const sections = useMemo(() => getSections(book.id), [book.id]);
  if (segments.length === 0) return null;

  const first = segments[0];
  const opensMidSection = first.para.paraIdx > 0 || first.charStart > 0;
  const runningHead = opensMidSection ? chapterOf(sections, first.para.sectionIdx) : null;

  return (
    <View
      style={{
        width: '100%',
        maxWidth: style.maxWidth + 2 * style.sideMargin,
        paddingHorizontal: style.sideMargin,
        alignSelf: 'center',
      }}>
      {runningHead && <ChapterHeading title={runningHead} style={style} running />}
      {segments.map((seg, i) => {
        const section = sections[seg.para.sectionIdx];
        const opensSection = seg.para.paraIdx === 0 && seg.charStart === 0;
        const text = seg.para.text.slice(seg.charStart, seg.charEnd).trim();
        return (
          <View key={seg.para.idx} style={{ marginBottom: style.lineHeight * 0.5 }}>
            {opensSection && section?.chapterTitle && <ChapterHeading title={section.chapterTitle} style={style} />}
            {opensSection && book.hasArticles && section?.articleNumber != null && (
              <Text style={[styles.article, { color: style.colors.gilt, fontSize: style.fontSize * 0.9 }]}>
                § {section.articleNumber}
              </Text>
            )}
            {i === 0 ? (
              <DropCapParagraph text={text} style={style} />
            ) : (
              <Text
                style={{
                  fontFamily: fonts.book,
                  fontSize: style.fontSize,
                  lineHeight: style.lineHeight,
                  color: style.colors.ink,
                  includeFontPadding: false,
                }}>
                {text}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

function ChapterHeading({ title, style, running }: { title: string; style: ReadingStyle; running?: boolean }) {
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
  chapter: { alignItems: 'center', marginTop: 8, marginBottom: 14 },
  chapterText: { fontFamily: fonts.book, textAlign: 'center' },
  rule: { height: 1, width: 40, marginTop: 8, opacity: 0.7 },
  article: { fontFamily: fonts.book, marginBottom: 4 },
});
