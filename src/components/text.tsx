import { StyleSheet, Text, View, type TextProps } from 'react-native';

import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'italic' | 'caption' | 'book';

type Props = TextProps & { variant?: Variant; color?: 'ink' | 'inkSoft' | 'rubric' | 'gilt' };

/** Themed text. UI text is Libre Caslon; `book` is the reading face. */
export function T({ variant = 'body', color, style, ...rest }: Props) {
  const { colors } = useTheme();
  const fallback = variant === 'caption' ? 'inkSoft' : 'ink';
  return <Text style={[styles[variant], { color: colors[color ?? fallback] }, style]} {...rest} />;
}

/** Small section heading in rubric with a gilt hairline beneath. */
export function SectionHeading({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionWrap} accessibilityRole="header">
      <T variant="heading" color="rubric">
        {children}
      </T>
      <View style={[styles.rule, { backgroundColor: colors.gilt }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  display: { fontFamily: fonts.display, fontSize: 30, lineHeight: 38 },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 31 },
  heading: { fontFamily: fonts.ui, fontWeight: '700', fontSize: 17, lineHeight: 24 },
  body: { fontFamily: fonts.ui, fontSize: 15, lineHeight: 23 },
  italic: { fontFamily: fonts.ui, fontStyle: 'italic', fontSize: 15, lineHeight: 23 },
  caption: { fontFamily: fonts.ui, fontStyle: 'italic', fontSize: 13, lineHeight: 19 },
  book: { fontFamily: fonts.book, fontSize: 17.6, lineHeight: 31.7 },
  sectionWrap: { marginTop: 28, marginBottom: 12 },
  rule: { height: StyleSheet.hairlineWidth * 2, width: 48, marginTop: 6, opacity: 0.8 },
});
