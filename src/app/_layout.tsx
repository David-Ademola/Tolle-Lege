import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { ensureBuiltins, removeUnfinishedImports } from '@/books/books';
import { ScriptureCardProvider } from '@/reader/scripture-card';
import { applyScheduleOnce } from '@/reading/schedule';
import { useReminderSync } from '@/reminder/reminder';
import { bibleDb } from '@/scripture/bible-db';
import { useDayRollover } from '@/state/day-rollover';
import { getSettings, useSettings } from '@/state/settings';
import { applyAppearance, useTheme } from '@/theme/theme';

SplashScreen.preventAutoHideAsync();
// Apply the saved appearance before the first frame so there is no flash.
applyAppearance(getSettings().appearance);
void removeUnfinishedImports();
ensureBuiltins();
applyScheduleOnce();
// Copy the Douay-Rheims table into place now, so the first card opens at once.
bibleDb().catch(() => {});

export default function RootLayout() {
  const { appearance } = useSettings();
  const { scheme, colors } = useTheme();
  useDayRollover();
  useReminderSync();

  useEffect(() => applyAppearance(appearance), [appearance]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.parchment);
  }, [colors.parchment]);

  useEffect(() => {
    SplashScreen.hide();
  }, []);

  const navTheme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.rubric,
        background: colors.parchment,
        card: colors.parchment2,
        text: colors.ink,
        border: colors.hairline,
        notification: colors.rubric,
      },
    };
  }, [scheme, colors]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider value={navTheme}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <ScriptureCardProvider>
          {/* The spec allows motion only for tab changes and bottom sheets. */}
          <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
            <Stack.Screen name="import" options={{ presentation: 'modal', gestureEnabled: false }} />
            <Stack.Screen name="reminder-setup" options={{ presentation: 'modal' }} />
          </Stack>
        </ScriptureCardProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
