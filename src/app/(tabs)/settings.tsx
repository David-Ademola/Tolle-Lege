import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Card, Choices, Stepper, WeekdayToggles } from '@/components/controls';
import { Screen } from '@/components/screen';
import { SectionHeading, T } from '@/components/text';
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

const PREVIEW =
  'Hearing the word of God with reverence and proclaiming it with faith, the sacred synod takes its direction from these words of St. John.';

export default function SettingsScreen() {
  const s = useSettings();
  const { colors } = useTheme();
  const fontSize = s.textSize * REM;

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

      <SectionHeading>Appearance</SectionHeading>
      <Choices
        label="Appearance"
        options={APPEARANCE}
        value={s.appearance}
        onChange={(appearance) => updateSettings({ appearance })}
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  previewWrap: { marginTop: 12 },
  hint: { marginBottom: 10 },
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
