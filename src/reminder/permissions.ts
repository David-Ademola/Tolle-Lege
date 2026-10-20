import { useEffect, useState } from 'react';
import { AppState, PermissionsAndroid, Platform } from 'react-native';

import ReadingReminder from '../../modules/reading-reminder';
import { getState, setState } from '@/state/data';

/** What the reminder is allowed to do. */
export type ReminderAccess = {
  /** Android 13+ asks; earlier versions allow unless turned off in settings. */
  notifications: boolean;
  /** Android 12+: ring at the exact minute rather than when the system finds convenient. */
  exact: boolean;
};

export function reminderAccess(): ReminderAccess {
  if (!ReadingReminder) return { notifications: true, exact: true };
  return { notifications: ReadingReminder.notificationsEnabled(), exact: ReadingReminder.canScheduleExactAlarms() };
}

/** Access, read again whenever the user comes back from system settings. */
export function useReminderAccess(): ReminderAccess {
  const [access, setAccess] = useState(reminderAccess);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setAccess(reminderAccess()));
    return () => sub.remove();
  }, []);
  return access;
}

/**
 * Asks for notification permission. Once Android stops asking (refused
 * twice, or switched off), opens the app's notification settings instead.
 */
export async function allowNotifications(): Promise<void> {
  if (!ReadingReminder || ReadingReminder.notificationsEnabled()) return;
  if (Platform.OS === 'android' && Platform.Version >= 33) {
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    if (result !== PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) return;
  }
  ReadingReminder.openNotificationSettings();
}

/** Opens the system page where the user allows exact alarms. */
export function allowExactTiming() {
  ReadingReminder?.openExactAlarmSettings();
}

const OFFERED_KEY = 'reminderSetupOffered';

/** The reminder setup screen is offered once, on first launch, if anything is missing. */
export function shouldOfferReminderSetup(): boolean {
  if (!ReadingReminder || getState(OFFERED_KEY, false)) return false;
  const { notifications, exact } = reminderAccess();
  return !notifications || !exact;
}

export function markReminderSetupOffered() {
  setState(OFFERED_KEY, true);
}
