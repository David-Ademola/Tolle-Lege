import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/controls';
import { T } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { motion } from '@/theme/tokens';

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const pad = (n: number) => String(n).padStart(2, '0');

/** "HH:MM", 24-hour. */
export const formatTime = (hour: number, minute: number) => `${pad(hour)}:${pad(minute)}`;

/** A bottom sheet to pick a time of day in two taps: an hour, then minutes in fives. */
export function TimePicker({
  visible,
  title,
  value,
  onChange,
  onClose,
}: {
  visible: boolean;
  title: string;
  /** "HH:MM" */
  value: string;
  onChange: (time: string) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [h0, m0] = value.split(':').map(Number);
  const [hour, setHour] = useState(h0);
  const [minute, setMinute] = useState(m0);

  const grid = (values: number[], selected: number, select: (v: number) => void, label: string) => (
    <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {values.map((v) => {
        const on = v === selected;
        return (
          <Pressable
            key={v}
            onPress={() => select(v)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${label} ${v}`}
            style={[
              styles.cell,
              { borderColor: on ? colors.rubric : colors.hairline, backgroundColor: on ? colors.rose : 'transparent' },
            ]}>
            <T color={on ? 'rubric' : 'ink'} textBreakStrategy="simple">
              {pad(v)}
            </T>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      onShow={() => {
        setHour(h0);
        setMinute(m0);
      }}
      statusBarTranslucent
      navigationBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} importantForAccessibility="no" />
      <Animated.View
        entering={SlideInDown.duration(motion.sheetMs)}
        style={[
          styles.sheet,
          { backgroundColor: colors.parchment2, borderTopColor: colors.gilt, paddingBottom: insets.bottom + 16 },
        ]}
        accessibilityViewIsModal>
        <View style={styles.head}>
          <T variant="heading" color="rubric" accessibilityRole="header">
            {title}
          </T>
          <T variant="title" color="rubric">
            {formatTime(hour, minute)}
          </T>
        </View>
        <T variant="caption" style={styles.label}>
          Hour
        </T>
        {grid(HOURS, hour, setHour, 'Hour')}
        <T variant="caption" style={styles.label}>
          Minutes
        </T>
        {grid(MINUTES, minute, setMinute, 'Minutes')}
        <View style={styles.done}>
          <Button
            label="Done"
            onPress={() => {
              onChange(formatTime(hour, minute));
              onClose();
            }}
          />
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(20,14,8,0.45)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    paddingTop: 18,
    paddingHorizontal: 20,
  },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  label: { marginTop: 10, marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  // Six to a row.
  cell: {
    width: '15%',
    flexGrow: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  done: { marginTop: 16 },
});
