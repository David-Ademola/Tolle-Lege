import { router } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/controls';
import { ChiRho } from '@/components/icons';
import { Screen } from '@/components/screen';
import { T } from '@/components/text';
import { allowExactTiming, allowNotifications, useReminderAccess } from '@/reminder/permissions';
import { syncReminder } from '@/reminder/reminder';
import { useSettings } from '@/state/settings';
import { useTheme } from '@/theme/theme';

/**
 * Explains the daily reminder and asks for what Android needs for it:
 * permission to notify (Android 13+) and to ring at the exact minute
 * (Android 12+). Each can also be left for later.
 */
export default function ReminderSetupScreen() {
  const { colors } = useTheme();
  const { reminderTime } = useSettings();
  const access = useReminderAccess();
  const needsExact = Platform.OS === 'android' && Platform.Version >= 31;
  const ready = access.notifications && access.exact;

  const close = () => {
    // Exact timing may have just been allowed; set the alarm again with it.
    void syncReminder(true);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <Screen>
      <View style={styles.center}>
        <ChiRho color={colors.gilt} size={64} />
      </View>
      <T variant="title" style={styles.centerText}>
        A daily alarm
      </T>
      <T style={styles.lead}>
        Tolle Lege can ring an alarm at {reminderTime} each day to call you to your reading, even when the app is closed
        or the phone is on silent. It stays quiet on your rest days, and on any day you have already finished your
        reading. Stop it from the notification, or by opening the app. You can change the time and the sound in
        Settings.
      </T>

      <Step
        number={1}
        title="Allow notifications"
        detail="The alarm rings with a notification. Tapping it opens today’s reading."
        done={access.notifications}
        action="Allow notifications"
        onPress={() => void allowNotifications()}
      />
      {needsExact && (
        <Step
          number={2}
          title="Allow exact timing"
          detail="This lets the alarm ring on the minute. Without it, Android may hold it back to save battery and ring late. Android opens a settings page: switch on ‘Allow setting alarms and reminders’, then come back."
          done={access.exact}
          action="Open settings"
          onPress={allowExactTiming}
        />
      )}

      <View style={styles.footer}>
        <Button label={ready ? 'Done' : 'Not now'} variant={ready ? 'solid' : 'outline'} onPress={close} />
      </View>
    </Screen>
  );
}

function Step({
  number,
  title,
  detail,
  done,
  action,
  onPress,
}: {
  number: number;
  title: string;
  detail: string;
  done: boolean;
  action: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.step, { borderColor: done ? colors.gilt : colors.hairline, backgroundColor: colors.parchment2 }]}>
      <View style={styles.stepHead}>
        <T variant="heading" color={done ? 'gilt' : 'rubric'}>
          {done ? '✓' : `${number}.`}
        </T>
        <T variant="heading" style={styles.flex}>
          {title}
        </T>
      </View>
      <T variant="caption" style={styles.detail}>
        {done ? 'Allowed.' : detail}
      </T>
      {!done && (
        <Pressable onPress={onPress} accessibilityRole="button" style={styles.stepAction}>
          <T color="rubric" variant="italic">
            {action}
          </T>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', marginTop: 8, marginBottom: 12 },
  centerText: { textAlign: 'center' },
  lead: { marginTop: 12, marginBottom: 20 },
  step: { borderWidth: 1, borderRadius: 6, padding: 14, marginBottom: 12 },
  stepHead: { flexDirection: 'row', gap: 10, alignItems: 'baseline' },
  flex: { flex: 1 },
  detail: { marginTop: 4 },
  stepAction: { alignSelf: 'flex-start', paddingVertical: 10 },
  footer: { marginTop: 12 },
});
