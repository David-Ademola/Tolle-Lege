import { NativeModule, requireOptionalNativeModule } from 'expo';

/** When the daily reminder rings and what it says. */
export type ReminderRule = {
  hour: number;
  minute: number;
  /** Seven flags, Sunday first. */
  restDays: boolean[];
  /** A "YYYY-MM-DD" day to skip because its reading is done. */
  skipDay: string | null;
  title: string;
  body: string;
  /** Deep link opened when the notification is tapped. */
  url: string;
  /** file:// URI of the alarm sound in app storage, or null for the default. */
  soundUri: string | null;
};

declare class ReadingReminderModule extends NativeModule {
  /** Saves the rule and sets the next alarm; resolves to its time in ms, or null. */
  configure(rule: ReminderRule): Promise<number | null>;
  /** Rings the alarm now, with its saved text and sound. */
  testNow(): Promise<void>;
  /** Silences a ringing alarm. */
  stop(): void;
  notificationsEnabled(): boolean;
  canScheduleExactAlarms(): boolean;
  openExactAlarmSettings(): void;
  openNotificationSettings(): void;
}

/** The Android reminder module; null where it isn't built in (tests, web). */
export default requireOptionalNativeModule<ReadingReminderModule>('ReadingReminder');
