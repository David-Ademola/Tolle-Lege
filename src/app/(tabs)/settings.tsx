import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BackupSection } from '@/backup/backup-section';
import { listBooks, setCurrentBook } from '@/books/books';
import { BookPicker } from '@/components/book-picker';
import { Card, Choices, Stepper, WeekdayToggles } from '@/components/controls';
import { TimePicker } from '@/components/time-picker';
import { Screen } from '@/components/screen';
import { SectionHeading, T } from '@/components/text';
import { addDays, dayKey, weekdayOf } from '@/lib/dates';
import { allowNotifications, useReminderAccess } from '@/reminder/permissions';
import { testReminder, useReminderState, type ReminderState } from '@/reminder/reminder';
import { chooseAlarmSound, MAX_SOUND_BYTES, resetAlarmSound } from '@/reminder/sound';
import { useQuery } from '@/state/data';
import {
  GOAL_CHOICES,
  HIGHLIGHT_LABEL_MAX,
  LINE_SPACING,
  SIDE_MARGIN,
  TEXT_SIZE,
  updateSettings,
  useSettings,
  type Appearance,
} from '@/state/settings';
import { useTheme } from '@/theme/theme';
import { fonts, highlightColors, REM } from '@/theme/tokens';

const APPEARANCE: { value: Appearance; label: string }[] = [
  { value: 'system', label: 'Match device' },
  { value: 'light', label: 'Always light' },
  { value: 'dark', label: 'Always dark' },
];

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** What to say about the alarm, and the setup link if something is missing. */
function alarmStatus(
  alarm: ReminderState,
  access: { notifications: boolean; exact: boolean },
): { text: string; link: string | null } {
  if (alarm.kind === 'unavailable') {
    return { text: 'This build of the app has no alarm. Install the latest build to turn it on.', link: null };
  }
  if (alarm.kind === 'failed') return { text: `The alarm couldn’t be set: ${alarm.message}`, link: null };
  if (!access.notifications)
    return { text: 'Notifications are off, so the alarm can’t ring.', link: 'Set up the alarm' };
  if (alarm.kind === 'pending') return { text: '', link: null };
  if (alarm.at === null) return { text: 'No alarm: every day is a rest day.', link: null };
  const lead = alarm.readToday ? 'Today’s reading is done, so the next alarm is' : 'Next alarm:';
  const next = `${lead} ${whenText(alarm.at)}.`;
  return access.exact
    ? { text: next, link: null }
    : { text: `${next} Without exact timing, Android may ring it late.`, link: 'Allow exact timing' };
}

/** "Today at 19:00", "Tomorrow at 19:00", "Sunday at 19:00". */
function whenText(at: number): string {
  const date = new Date(at);
  const day = dayKey(date);
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  const name = day === dayKey() ? 'Today' : day === addDays(dayKey(), 1) ? 'Tomorrow' : DAY_NAMES[date.getDay()];
  return `${name} at ${time}`;
}

const PREVIEW =
  'Hearing the word of God with reverence and proclaiming it with faith, the sacred synod takes its direction from these words of St. John.';

export default function SettingsScreen() {
  const s = useSettings();
  const { colors } = useTheme();
  const fontSize = s.textSize * REM;
  const books = useQuery(() => listBooks());
  /** Weekday whose book is being chosen. */
  const [picking, setPicking] = useState<number | null>(null);
  const [choosingTime, setChoosingTime] = useState(false);
  const [soundNote, setSoundNote] = useState<string | null>(null);
  const access = useReminderAccess();
  const reminderStatus = alarmStatus(useReminderState(), access);

  const pickSound = async () => {
    setSoundNote(null);
    const result = await chooseAlarmSound();
    if (result === 'too-large') {
      setSoundNote(`That file is over ${MAX_SOUND_BYTES / 1024 / 1024} MB. Choose a shorter sound.`);
    }
  };

  const test = async () => {
    if (!access.notifications) await allowNotifications();
    await testReminder();
  };

  const schedule = (weekday: number, id: string | null) => {
    updateSettings({ weeklySchedule: s.weeklySchedule.map((b, i) => (i === weekday ? id : b)) });
    // Scheduling a book for today opens it now rather than tomorrow week.
    if (id && weekday === weekdayOf(dayKey())) setCurrentBook(id);
  };

  return (
    <Screen>
      <T variant="title">Settings</T>

      <SectionHeading>Daily reading goal</SectionHeading>
      <Choices
        label="Daily reading goal"
        options={GOAL_CHOICES.map((m) => ({ value: m, label: `${m} min` }))}
        value={s.goalMinutes}
        onChange={(goalMinutes) => updateSettings({ goalMinutes })}
      />

      <SectionHeading>Reminder</SectionHeading>
      <Pressable
        onPress={() => setChoosingTime(true)}
        accessibilityRole="button"
        accessibilityLabel={`Reminder time, ${s.reminderTime}`}
        style={({ pressed }) => [styles.dayRow, { borderBottomColor: colors.hairline, opacity: pressed ? 0.7 : 1 }]}>
        <T style={styles.dayBook}>Reminder time</T>
        <T color="rubric">{s.reminderTime} ›</T>
      </Pressable>
      <T variant="caption" style={styles.status}>
        {reminderStatus.text}
        {reminderStatus.link && (
          <T variant="caption" color="rubric" onPress={() => router.push('/reminder-setup')} accessibilityRole="link">
            {` ${reminderStatus.link}`}
          </T>
        )}
      </T>
      <TimePicker
        visible={choosingTime}
        title="Reminder time"
        value={s.reminderTime}
        onChange={(reminderTime) => updateSettings({ reminderTime })}
        onClose={() => setChoosingTime(false)}
      />

      <SectionHeading>Alarm sound</SectionHeading>
      <T>{s.alarmSoundName ?? 'Your phone’s alarm tone'}</T>
      <View style={styles.soundActions}>
        <SoundAction label="Choose a sound…" onPress={() => void pickSound()} />
        {s.alarmSoundUri && <SoundAction label="Use default" onPress={resetAlarmSound} />}
        <SoundAction label="Test" onPress={() => void test()} />
      </View>
      {soundNote && (
        <T variant="caption" color="rubric">
          {soundNote}
        </T>
      )}

      <SectionHeading>Appearance</SectionHeading>
      <Choices
        label="Appearance"
        options={APPEARANCE}
        value={s.appearance}
        onChange={(appearance) => updateSettings({ appearance })}
      />

      <SectionHeading>Weekly schedule</SectionHeading>
      <T variant="caption" style={styles.hint}>
        On a scheduled day, Today opens that book. You can still switch books that day.
      </T>
      {DAY_NAMES.map((name, i) => {
        const title = books.find((b) => b.id === s.weeklySchedule[i])?.title ?? null;
        return (
          <Pressable
            key={name}
            onPress={() => setPicking(i)}
            accessibilityRole="button"
            accessibilityLabel={`${name}: ${title ?? 'no book'}`}
            accessibilityHint="Choose the book read on this day"
            style={({ pressed }) => [
              styles.dayRow,
              { borderBottomColor: colors.hairline, opacity: pressed ? 0.7 : 1 },
            ]}>
            <T style={styles.dayName}>{name}</T>
            <T
              color={title ? 'ink' : 'inkSoft'}
              variant={title ? 'body' : 'italic'}
              numberOfLines={1}
              style={styles.dayBook}>
              {title ?? 'No book'}
            </T>
            <T color="rubric">›</T>
          </Pressable>
        );
      })}
      <BookPicker
        visible={picking !== null}
        title={picking !== null ? DAY_NAMES[picking] : ''}
        books={books}
        value={picking !== null ? (s.weeklySchedule[picking] ?? null) : null}
        onChange={(id) => picking !== null && schedule(picking, id)}
        onClose={() => setPicking(null)}
      />

      <SectionHeading>Reading</SectionHeading>
      <Stepper
        label="Text size"
        value={s.textSize}
        {...TEXT_SIZE}
        format={(v) => v.toFixed(2)}
        onChange={(textSize) => updateSettings({ textSize })}
      />
      <Stepper
        label="Line spacing"
        value={s.lineSpacing}
        {...LINE_SPACING}
        format={(v) => v.toFixed(1)}
        onChange={(lineSpacing) => updateSettings({ lineSpacing })}
      />
      <Stepper
        label="Side margins"
        value={s.sideMargin}
        {...SIDE_MARGIN}
        format={(v) => `${v} px`}
        onChange={(sideMargin) => updateSettings({ sideMargin })}
      />
      <View style={styles.previewWrap}>
        <Card>
          <Text
            style={{
              fontFamily: fonts.book,
              fontSize,
              lineHeight: fontSize * s.lineSpacing,
              color: colors.ink,
              marginHorizontal: s.sideMargin,
            }}>
            <Text style={{ color: colors.rubric, fontSize: fontSize * 1.6 }}>{PREVIEW[0]}</Text>
            {PREVIEW.slice(1)}
          </Text>
        </Card>
      </View>

      <SectionHeading>Rest days</SectionHeading>
      <T variant="caption" style={styles.hint}>
        No reminder rings on rest days, and they don&apos;t break your streak.
      </T>
      <WeekdayToggles value={s.restDays} onChange={(restDays) => updateSettings({ restDays })} />

      <SectionHeading>Highlight colors</SectionHeading>
      {highlightColors.map((c, i) => (
        <View key={c.name} style={styles.labelRow}>
          <View style={[styles.dot, { backgroundColor: c.dot }]} />
          <TextInput
            value={s.highlightLabels[i]}
            maxLength={HIGHLIGHT_LABEL_MAX}
            onChangeText={(t) =>
              updateSettings({ highlightLabels: s.highlightLabels.map((l, j) => (j === i ? t : l)) })
            }
            onEndEditing={() => {
              if (!s.highlightLabels[i].trim()) {
                updateSettings({ highlightLabels: s.highlightLabels.map((l, j) => (j === i ? c.name : l)) });
              }
            }}
            accessibilityLabel={`Label for ${c.name} highlights`}
            placeholder={c.name}
            placeholderTextColor={colors.inkSoft}
            style={[styles.input, { color: colors.ink, borderColor: colors.hairline }]}
          />
        </View>
      ))}

      <BackupSection />
    </Screen>
  );
}

/** A text action with a full-size touch target. */
function SoundAction({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.soundAction}>
      <T color="rubric" variant="italic">
        {label}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  previewWrap: { marginTop: 12 },
  hint: { marginBottom: 10 },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dayName: { width: 100 },
  status: { marginTop: 8 },
  soundActions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, marginTop: 2, marginBottom: 4 },
  soundAction: { minHeight: 44, justifyContent: 'center' },
  dayBook: { flex: 1 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  dot: { width: 18, height: 18, borderRadius: 9 },
  input: {
    flex: 1,
    fontFamily: fonts.ui,
    fontSize: 15,
    borderBottomWidth: 1,
    paddingVertical: 6,
  },
});
