import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '../../constants/theme';
import type { Timeframe } from '../../types/market';
import { REPLAY_INTERVALS, type ReplayIntervalId } from '../../types/replay';
import { requiresAggregateTradeMode } from '../../utils/replayEngine';

interface ReplayIntervalSelectorProps {
  visible: boolean;
  timeframe: Timeframe;
  selected: ReplayIntervalId;
  onSelect: (intervalId: ReplayIntervalId) => void;
  onClose: () => void;
}

export function ReplayIntervalSelector({
  visible,
  timeframe,
  selected,
  onSelect,
  onClose,
}: ReplayIntervalSelectorProps) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <View style={styles.menu}>
          <ScrollView style={styles.list} bounces={false}>
            {REPLAY_INTERVALS.map((interval) => {
              const tradeMode = requiresAggregateTradeMode(timeframe, interval.id);
              const active = interval.id === selected;
              return (
                <Pressable
                  key={interval.id}
                  style={[styles.item, active && styles.itemActive]}
                  onPress={() => {
                    onSelect(interval.id);
                    onClose();
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`${interval.label} ${tradeMode ? 'aggregate trade mode' : 'candle mode'}`}
                >
                  <Text style={[styles.itemText, active && styles.itemTextActive]}>
                    {interval.label}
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
    maxHeight: '60%',
  },
  list: {
    maxHeight: 340,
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
