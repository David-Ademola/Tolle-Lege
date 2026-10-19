import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { T } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

/** In-book search: query field, "3 of 17", previous / next, close. */
export function FindBar({
  query,
  onQuery,
  position,
  total,
  searching,
  onPrev,
  onNext,
  onClose,
}: {
  query: string;
  onQuery: (q: string) => void;
  position: number;
  total: number | null;
  searching: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const short = query.trim().length < 3;
  const status = short ? '' : searching || total === null ? '…' : total === 0 ? 'None' : `${position + 1} of ${total}`;
  const disabled = !total;

  const button = (label: string, a11y: string, onPress: () => void, off = false) => (
    <Pressable
      onPress={onPress}
      disabled={off}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={[styles.button, { opacity: off ? 0.35 : 1 }]}>
      <T variant="heading" color="rubric">
        {label}
      </T>
    </Pressable>
  );

  return (
    <View style={[styles.bar, { borderTopColor: colors.hairline }]}>
      <TextInput
        value={query}
        onChangeText={onQuery}
        autoFocus={!query}
        placeholder="Find in this book…"
        placeholderTextColor={colors.inkSoft}
        returnKeyType="search"
        onSubmitEditing={onNext}
        autoCorrect={false}
        accessibilityLabel="Find in this book"
        style={[styles.input, { color: colors.ink, borderColor: colors.hairline, backgroundColor: colors.parchment }]}
      />
      <T variant="caption" style={styles.status} accessibilityLiveRegion="polite">
        {status}
      </T>
      {button('‹', 'Previous match', onPrev, disabled)}
      {button('›', 'Next match', onNext, disabled)}
      {button('×', 'Close find', onClose)}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingTop: 8,
    marginTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontFamily: fonts.ui,
    fontSize: 15,
  },
  status: { minWidth: 58, textAlign: 'center' },
  button: { width: 34, height: 40, alignItems: 'center', justifyContent: 'center' },
});
