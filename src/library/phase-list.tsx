import { Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/components/text';
import type { Phase } from '@/data/phases';
import { openReader } from '@/library/open-reader';
import { toggleTick, type ChecklistItem } from '@/library/phases';
import { useTheme } from '@/theme/theme';

/** One phase of the curriculum: what it covers, and its primary texts to tick off. */
export function PhaseBlock({ phase, items }: { phase: Phase; items: ChecklistItem[] }) {
  const { colors } = useTheme();
  const done = items.filter((i) => i.ticked).length;
  return (
    <View style={[styles.phase, { borderBottomColor: colors.hairline }]}>
      <T variant="heading" color="rubric" accessibilityRole="header">
        {phase.title}
      </T>
      <T variant="caption" color="gilt">
        {phase.duration} · {done} of {items.length} done
      </T>
      <T style={styles.description}>{phase.description}</T>
      {items.map((item) => (
        <CheckRow key={item.id} item={item} />
      ))}
    </View>
  );
}

function CheckRow({ item }: { item: ChecklistItem }) {
  const { colors } = useTheme();
  // Read books tick themselves; the box then can't be unticked by hand.
  const fill = item.read ? colors.gilt : colors.rubric;
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => toggleTick(item.id)}
        disabled={item.read}
        hitSlop={6}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.ticked, disabled: item.read }}
        accessibilityLabel={item.note ? `${item.label}, ${item.note}` : item.label}
        accessibilityHint={item.read ? 'Ticked: its book has been read' : undefined}
        style={styles.check}>
        <View
          style={[
            styles.box,
            { borderColor: item.ticked ? fill : colors.inkSoft, backgroundColor: item.ticked ? fill : 'transparent' },
          ]}>
          {item.ticked && <T style={[styles.tick, { color: colors.parchment }]}>✓</T>}
        </View>
        <View style={styles.flex}>
          <T color={item.ticked ? 'inkSoft' : 'ink'}>{item.label}</T>
          {(item.note || item.read) && (
            <T variant="caption">{[item.note, item.read && 'read'].filter(Boolean).join(' · ')}</T>
          )}
        </View>
      </Pressable>
      {item.book && (
        <Pressable
          onPress={() => openReader(item.book!.id)}
          hitSlop={8}
          accessibilityRole="link"
          accessibilityLabel={`Open ${item.book.title}`}
          style={styles.open}>
          <T variant="italic" color="rubric">
            Open
          </T>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  phase: { paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth, gap: 2 },
  description: { marginTop: 6, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  check: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  box: { width: 20, height: 20, borderRadius: 3, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  tick: { fontSize: 14, lineHeight: 16 },
  flex: { flex: 1 },
  open: { paddingVertical: 8, paddingLeft: 8 },
});
