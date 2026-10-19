import type { ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/theme';

const grain = require('@/assets/images/paper-grain.png');

/** Parchment background with a faint paper grain on the light theme. */
export function Paper({ children, style }: { children?: ReactNode; style?: ViewStyle }) {
  const { scheme, colors } = useTheme();
  return (
    <View style={[styles.fill, { backgroundColor: colors.parchment }, style]}>
      {scheme === 'light' && (
        <Image
          source={grain}
          resizeMode="repeat"
          style={[StyleSheet.absoluteFill, styles.grain]}
          pointerEvents="none"
        />
      )}
      {children}
    </View>
  );
}

/**
 * A scrolling tab screen: paper background, safe-area top padding, centered
 * column. `overlay` floats above the scroll view (e.g. a bottom sheet), with
 * `bottomSpace` extra room so the last lines can scroll clear of it.
 */
export function Screen({
  children,
  scroll = true,
  overlay,
  bottomSpace = 0,
}: {
  children: ReactNode;
  scroll?: boolean;
  overlay?: ReactNode;
  bottomSpace?: number;
}) {
  const insets = useSafeAreaInsets();
  const content = <View style={[styles.column, { paddingTop: insets.top + 16 }]}>{children}</View>;
  return (
    <Paper>
      {scroll ? (
        <ScrollView contentContainerStyle={{ paddingBottom: 32 + bottomSpace }} keyboardShouldPersistTaps="handled">
          {content}
        </ScrollView>
      ) : (
        content
      )}
      {overlay}
    </Paper>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  grain: { opacity: 0.05, mixBlendMode: 'multiply' },
  column: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 20 },
});
