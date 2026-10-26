import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/components/text';
import { useTheme } from '@/theme/theme';

/** A row of mutually exclusive choices, e.g. goal minutes or appearance. */
export function Choices<V extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: V; label: string }[];
  value: V;
  onChange: (v: V) => void;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrapRow} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            hitSlop={4}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            style={[
              styles.chip,
              { borderColor: on ? colors.rubric : colors.hairline, backgroundColor: on ? colors.rose : 'transparent' },
            ]}>
            {/* Android's default high-quality line breaking measures Caslon a touch narrower
                than it draws it, so a shrink-wrapped label's last word wrapped out of sight. */}
            <T color={on ? 'rubric' : 'ink'} numberOfLines={1} textBreakStrategy="simple">
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** − value + stepper for bounded numeric settings. */
export function Stepper({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}) {
  const { colors } = useTheme();
  const set = (v: number) => onChange(Math.round(Math.min(max, Math.max(min, v)) * 100) / 100);
  const btn = (sign: -1 | 1) => {
    const disabled = sign < 0 ? value <= min : value >= max;
    return (
      <Pressable
        onPress={() => set(value + sign * step)}
        disabled={disabled}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`${sign < 0 ? 'Decrease' : 'Increase'} ${label.toLowerCase()}`}
        style={[styles.stepBtn, { borderColor: colors.hairline, opacity: disabled ? 0.35 : 1 }]}>
        <T variant="heading" color="rubric">
          {sign < 0 ? '−' : '+'}
        </T>
      </Pressable>
    );
  };
  return (
    <View
      style={[styles.row, styles.stepRow]}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: format(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => set(value + (e.nativeEvent.actionName === 'increment' ? step : -step))}>
      <T style={styles.grow}>{label}</T>
      {btn(-1)}
      <T style={styles.stepValue}>{format(value)}</T>
      {btn(1)}
    </View>
  );
}

/** Seven weekday toggles, Sunday first. */
const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function WeekdayToggles({ value, onChange }: { value: boolean[]; onChange: (v: boolean[]) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      {DAYS.map((d, i) => {
        const on = value[i];
        return (
          <Pressable
            key={i}
            onPress={() => onChange(value.map((x, j) => (j === i ? !x : x)))}
            accessibilityRole="switch"
            accessibilityLabel={DAY_NAMES[i]}
            accessibilityState={{ checked: on }}
            style={[
              styles.day,
              { borderColor: on ? colors.rubric : colors.hairline, backgroundColor: on ? colors.rose : 'transparent' },
            ]}>
            <T color={on ? 'rubric' : 'inkSoft'}>{d}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Solid rubric button for the main action, or an outlined one. */
export function Button({
  label,
  onPress,
  variant = 'solid',
  disabled,
}: {
  label: string;
  onPress: () => void;
  variant?: 'solid' | 'outline';
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const solid = variant === 'solid';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: solid ? colors.rubric : 'transparent',
          borderColor: colors.rubric,
          opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
        },
      ]}>
      <T style={{ color: solid ? colors.parchment : colors.rubric, textAlign: 'center' }}>{label}</T>
    </Pressable>
  );
}

export function Card({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.parchment2, borderColor: colors.hairline }]}>{children}</View>
  );
}

export const weekdayNames = DAY_NAMES;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grow: { flex: 1 },
  chip: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 6,
    minHeight: 36,
    justifyContent: 'center',
  },
  stepRow: { minHeight: 48 },
  stepBtn: { width: 40, height: 40, borderWidth: 1, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 56, textAlign: 'center' },
  day: { flex: 1, minHeight: 44, borderWidth: 1, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  card: { borderWidth: 1, borderRadius: 6, padding: 16 },
  button: {
    borderWidth: 1,
    borderRadius: 4,
    paddingVertical: 12,
    paddingHorizontal: 18,
    minHeight: 48,
    justifyContent: 'center',
  },
});
