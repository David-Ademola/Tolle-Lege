import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { ReadingStyle } from '@/reader/reading-style';
import { bookFontMetrics as M, fonts } from '@/theme/tokens';

const GAP = 6;
/** Leading punctuation (an opening quote) rides along with the initial letter. */
const INITIAL = /^[^\p{L}\p{N}]*[\p{L}\p{N}]/u;

/**
 * A paragraph whose first letter is a two-line rubric drop cap.
 *
 * React Native cannot wrap text around a floated letter, so the text is laid
 * out once off-screen at the narrower width to find where line two ends; the
 * first two lines then sit beside the initial and the rest runs full width.
 */
export function DropCapParagraph({ text, style }: { text: string; style: ReadingStyle }) {
  const { fontSize, lineHeight, colors } = style;
  const [width, setWidth] = useState(0);
  const [capWidth, setCapWidth] = useState(0);
  const [split, setSplit] = useState<{ key: string; at: number } | null>(null);

  const body = { fontFamily: fonts.book, fontSize, lineHeight, color: colors.ink, includeFontPadding: false } as const;
  const initial = INITIAL.exec(text)?.[0];
  if (!initial) return <Text style={body}>{text}</Text>;

  const rest = text.slice(initial.length);
  // Size the initial so its cap height spans two lines, and seat its baseline
  // on the baseline of line two (half the leading sits above each line).
  const capSize = fontSize + lineHeight / M.capHeight;
  const baseline2 = lineHeight + (lineHeight - (M.ascent + M.descent) * fontSize) / 2 + M.ascent * fontSize;
  const capStyle = {
    fontFamily: fonts.book,
    fontSize: capSize,
    lineHeight: Math.round((M.ascent + M.descent) * capSize),
    marginTop: baseline2 - M.ascent * capSize,
    color: colors.rubric,
    includeFontPadding: false,
  } as const;

  const key = `${width}|${capWidth}|${fontSize}|${lineHeight}|${text}`;
  const measured = split?.key === key ? split.at : null;
  const head = measured === null ? rest : rest.slice(0, measured);
  const tail = measured === null ? '' : rest.slice(measured);

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={measured === null ? styles.hidden : undefined}
      accessible
      accessibilityLabel={text}>
      <View style={[styles.row, { minHeight: lineHeight * 2 }]}>
        <View style={[styles.cap, { height: lineHeight * 2 }]} onLayout={(e) => setCapWidth(e.nativeEvent.layout.width)}>
          <Text style={capStyle}>{initial}</Text>
        </View>
        <Text style={[body, styles.flex]}>{head}</Text>
      </View>
      {tail ? <Text style={body}>{tail}</Text> : null}
      {measured === null && width > 0 && capWidth > 0 && (
        <Text
          style={[body, styles.measure, { width: width - capWidth }]}
          onTextLayout={(e) => {
            const lines = e.nativeEvent.lines;
            const at = lines.length <= 2 ? rest.length : lines[0].text.length + lines[1].text.length;
            setSplit({ key, at });
          }}>
          {rest}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  cap: { paddingRight: GAP, overflow: 'visible' },
  flex: { flex: 1 },
  hidden: { opacity: 0 },
  measure: { position: 'absolute', top: 0, left: 0, opacity: 0 },
});
