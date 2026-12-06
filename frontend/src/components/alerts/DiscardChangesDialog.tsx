import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '../../constants/theme';

interface DiscardChangesDialogProps {
  visible: boolean;
  title?: string;
  onDiscard: () => void;
  onKeepEditing: () => void;
}

export function DiscardChangesDialog({
  visible,
  title = 'Discard unsaved changes?',
  onDiscard,
  onKeepEditing,
}: DiscardChangesDialogProps) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onKeepEditing}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <View style={styles.row}>
            <Pressable
              style={styles.discard}
              onPress={onDiscard}
              accessibilityRole="button"
              accessibilityLabel="Discard"
            >
              <Text style={styles.discardText}>Discard</Text>
            </Pressable>
            <Pressable
              style={styles.keep}
              onPress={onKeepEditing}
              accessibilityRole="button"
              accessibilityLabel="Keep editing"
            >
              <Text style={styles.keepText}>Keep editing</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlayStrong,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.backgroundSecondary,
    padding: spacing.md,
    gap: spacing.md,
  },
  title: {
    ...typography.title,
    color: colors.textPrimary,
    fontSize: 14,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  discard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: radii.xs,
    backgroundColor: colors.accentGreen,
  },
  discardText: {
    ...typography.label,
    color: colors.textOnAccent,
    fontWeight: '700',
  },
  keep: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: radii.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.backgroundPanel,
  },
  keepText: {
    ...typography.label,
    color: colors.textSecondary,
  },
});
