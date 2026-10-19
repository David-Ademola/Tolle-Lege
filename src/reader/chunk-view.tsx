import { useMemo } from 'react';
import { View } from 'react-native';

import { getSections, type Book, type Section } from '@/books/books';
import type { Segment } from '@/reading/chunk';
import { ChapterHeading, ParagraphView } from '@/reader/paragraph-view';
import { useReadingStyle } from '@/reader/reading-style';

/** The chapter a section belongs to: the nearest section at or before it with a title. */
export function chapterOf(sections: Section[], idx: number): string | null {
  for (let i = idx; i >= 0; i--) {
    const title = sections[i]?.chapterTitle;
    if (title) return title;
  }
  return null;
}

/** Renders a run of paragraph slices (Today's reading) with headings, § labels and a drop cap. */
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
      {segments.map((seg, i) => (
        <ParagraphView
          key={seg.para.idx}
          para={seg.para}
          section={sections[seg.para.sectionIdx]}
          hasArticles={book.hasArticles}
          style={style}
          start={seg.charStart}
          end={seg.charEnd}
          dropCap={i === 0}
        />
      ))}
    </View>
  );
}
