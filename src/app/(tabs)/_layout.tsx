import { router, Tabs } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';

import { HomeIcon, LibraryIcon, SettingsIcon, TodayIcon } from '@/components/icons';
import { markReminderSetupOffered, shouldOfferReminderSetup } from '@/reminder/permissions';
import { useTheme } from '@/theme/theme';
import { motion } from '@/theme/tokens';

export default function TabLayout() {
  const { colors } = useTheme();

  // Offer the daily reminder once, on first launch, if Android hasn't allowed it yet.
  useEffect(() => {
    if (!shouldOfferReminderSetup()) return;
    markReminderSetupOffered();
    router.push('/reminder-setup');
  }, []);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarActiveTintColor: colors.rubric,
        tabBarInactiveTintColor: colors.inkSoft,
        tabBarStyle: {
          backgroundColor: colors.parchment2,
          borderTopColor: colors.hairline,
          borderTopWidth: StyleSheet.hairlineWidth,
          elevation: 0,
        },
        sceneStyle: { backgroundColor: colors.parchment },
        animation: 'fade',
        transitionSpec: { animation: 'timing', config: { duration: motion.tabFadeMs } },
        // Fade in while settling up from a few px below.
        sceneStyleInterpolator: ({ current }) => ({
          sceneStyle: {
            opacity: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 1, 0] }),
            transform: [
              { translateY: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [6, 0, 6] }) },
            ],
          },
        }),
      }}>
      <Tabs.Screen
        name="index"
        options={{ tabBarAccessibilityLabel: 'Home', tabBarIcon: ({ color }) => <HomeIcon color={color} size={24} /> }}
      />
      <Tabs.Screen
        name="today"
        options={{
          tabBarAccessibilityLabel: 'Today',
          tabBarIcon: ({ color }) => <TodayIcon color={color} size={27} />,
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          tabBarAccessibilityLabel: 'Library',
          tabBarIcon: ({ color }) => <LibraryIcon color={color} size={27} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          tabBarAccessibilityLabel: 'Settings',
          tabBarIcon: ({ color }) => <SettingsIcon color={color} size={24} />,
        }}
      />
    </Tabs>
  );
}
