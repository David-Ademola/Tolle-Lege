import { Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/components/text';
import { useTheme } from '@/theme/theme';

/** A row of text tabs within a screen; the active one in rubric over a gilt rule. */
export function Segments<V extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: V; label: string; count?: number }[];
  value: V;
  onChange: (v: V) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderBottomColor: colors.hairline }]} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.count !== undefined ? `${o.label}, ${o.count}` : o.label}
            style={styles.tab}>
            <T color={on ? 'rubric' : 'inkSoft'} numberOfLines={1}>
              {o.label}
              {o.count ? <T variant="caption" color={on ? 'gilt' : 'inkSoft'}>{` ${o.count}`}</T> : null}
            </T>
            <View style={[styles.rule, { backgroundColor: on ? colors.gilt : 'transparent' }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  // Tabs share the row by the width of their labels, so four fit on a phone.
  tab: {
    flexGrow: 1,
    flexBasis: 'auto',
    alignItems: 'center',
    paddingTop: 10,
    paddingHorizontal: 4,
    minHeight: 44,
    justifyContent: 'space-between',
  },
  rule: { height: 2, alignSelf: 'stretch', marginHorizontal: 8, marginTop: 8 },
});
