import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '../../constants/theme';

interface ReplayHelpProps {
  visible: boolean;
  onClose: () => void;
}

const HELP_ITEMS = [
  'Tap a closed historical candle to start Replay from that bar.',
  'Candle Replay advances completed historical candles.',
  'Aggregate-trade Replay builds candles from real Binance aggTrades.',
  '1 tick = one aggregate trade (not a raw exchange execution).',
  '150/350/650ms advance by historical market-time windows of trades.',
  'Play / Pause starts or freezes playback; Step advances one interval.',
  'Skip jumps to the next chart candle boundary, then stays paused.',
  'Speed scales wall-clock cadence (base 350ms at 1x).',
  'Scissors reselects a start from the full historical series.',
  'Hide keeps playback running; Exit always restores the live chart.',
];

export function ReplayHelp({ visible, onClose }: ReplayHelpProps) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <View style={styles.card}>
          <Text style={styles.title}>Replay help</Text>
          <Text style={styles.subtitle}>Touch controls for mobile Replay</Text>
          {HELP_ITEMS.map((item) => (
            <Text key={item} style={styles.item}>
              • {item}
            </Text>
          ))}
          <Pressable
            onPress={onClose}
            style={styles.closeButton}
            accessibilityRole="button"
            accessibilityLabel="Close replay help"
          >
            <Text style={styles.closeText}>Close</Text>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.backgroundSecondary,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: {
    ...typography.title,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  item: {
    ...typography.caption,
    color: colors.textPrimary,
    lineHeight: 18,
  },
  closeButton: {
    marginTop: spacing.md,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.accentGreen,
  },
  closeText: {
    ...typography.label,
    color: colors.accentGreen,
  },
});
