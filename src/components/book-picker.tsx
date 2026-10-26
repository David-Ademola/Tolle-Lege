import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Book } from '@/books/books';
import { T } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { motion } from '@/theme/tokens';

/** A bottom sheet to choose one book, or none. */
export function BookPicker({
  visible,
  title,
  books,
  value,
  onChange,
  onClose,
}: {
  visible: boolean;
  title: string;
  books: Book[];
  value: string | null;
  onChange: (id: string | null) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const options: { id: string | null; label: string }[] = [
    { id: null, label: 'No book' },
    ...books.map((b) => ({ id: b.id, label: b.title })),
  ];
  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} importantForAccessibility="no" />
      <Animated.View
        entering={SlideInDown.duration(motion.sheetMs)}
        style={[
          styles.sheet,
          { backgroundColor: colors.parchment2, borderTopColor: colors.gilt, paddingBottom: insets.bottom + 12 },
        ]}
        accessibilityViewIsModal>
        <T variant="heading" color="rubric" accessibilityRole="header" style={styles.title}>
          {title}
        </T>
        <ScrollView style={styles.list} accessibilityRole="radiogroup">
          {options.map((o) => {
            const on = o.id === value;
            return (
              <Pressable
                key={o.id ?? 'none'}
                onPress={() => {
                  onChange(o.id);
                  onClose();
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                style={({ pressed }) => [
                  styles.option,
                  { borderBottomColor: colors.hairline, opacity: pressed ? 0.7 : 1 },
                ]}>
                <View style={[styles.radio, { borderColor: on ? colors.rubric : colors.inkSoft }]}>
                  {on && <View style={[styles.radioDot, { backgroundColor: colors.rubric }]} />}
                </View>
                <T color={on ? 'rubric' : o.id ? 'ink' : 'inkSoft'} style={styles.flex} numberOfLines={2}>
                  {o.label}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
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
    maxHeight: '70%',
    borderTopWidth: 1,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    paddingTop: 18,
    paddingHorizontal: 20,
  },
  title: { marginBottom: 8 },
  list: { flexGrow: 0 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  flex: { flex: 1 },
});
