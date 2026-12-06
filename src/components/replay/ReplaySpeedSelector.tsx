import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '../../constants/theme';
import { REPLAY_SPEEDS, type ReplaySpeed } from '../../types/replay';

interface ReplaySpeedSelectorProps {
  visible: boolean;
  selected: ReplaySpeed;
  onSelect: (speed: ReplaySpeed) => void;
  onClose: () => void;
}

export function ReplaySpeedSelector({
  visible,
  selected,
  onSelect,
  onClose,
}: ReplaySpeedSelectorProps) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <View style={styles.menu}>
          <ScrollView bounces={false} style={styles.list}>
            {REPLAY_SPEEDS.map((speed) => {
              const active = speed === selected;
              return (
                <Pressable
                  key={speed}
                  style={[styles.item, active && styles.itemActive]}
                  onPress={() => {
                    onSelect(speed);
                    onClose();
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`${speed}x speed`}
                >
                  <Text style={[styles.itemText, active && styles.itemTextActive]}>
                    {speed}x
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
    padding: spacing.md,
  },
  menu: {
    borderRadius: radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.backgroundPanel,
    overflow: 'hidden',
    maxHeight: 320,
  },
  list: {
    maxHeight: 320,
  },
  item: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderSubtle,
  },
  itemActive: {
    backgroundColor: colors.accentGreenMuted,
  },
  itemText: {
    ...typography.label,
    color: colors.textSecondary,
    fontSize: 12,
  },
  itemTextActive: {
    color: colors.accentGreen,
    fontWeight: '700',
  },
});
