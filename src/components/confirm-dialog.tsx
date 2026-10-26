import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/controls';
import { T } from '@/components/text';
import { useTheme } from '@/theme/theme';

/** In-app confirmation, used instead of system alert dialogs. */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <View style={styles.backdrop}>
        {/* A tap outside cancels; screen readers use Cancel or the back gesture. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} importantForAccessibility="no" />
        <View
          style={[styles.card, { backgroundColor: colors.parchment, borderColor: colors.gilt }]}
          accessibilityViewIsModal>
          <T variant="heading" color="rubric" accessibilityRole="header">
            {title}
          </T>
          <T style={styles.message}>{message}</T>
          <View style={styles.buttons}>
            <View style={styles.flex}>
              <Button label="Cancel" variant="outline" onPress={onCancel} />
            </View>
            <View style={styles.flex}>
              <Button label={confirmLabel} onPress={onConfirm} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(20,14,8,0.55)', justifyContent: 'center', padding: 24 },
  card: { borderWidth: 1, borderRadius: 6, padding: 20, maxWidth: 420, width: '100%', alignSelf: 'center' },
  message: { marginTop: 8, marginBottom: 20 },
  buttons: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
});
