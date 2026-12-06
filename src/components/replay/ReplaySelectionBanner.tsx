import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Scissors, X } from 'lucide-react-native';

import {
  colors,
  iconSizes,
  radii,
  spacing,
  typography,
} from '../../constants/theme';

interface ReplaySelectionBannerProps {
  error?: string | null;
  onCancel: () => void;
}

export function ReplaySelectionBanner({
  error,
  onCancel,
}: ReplaySelectionBannerProps) {
  return (
    <View style={styles.root} accessibilityRole="summary">
      <View style={styles.row}>
        <Scissors color={colors.accentGreen} size={iconSizes.sm} strokeWidth={2.2} />
        <Text style={styles.instruction} numberOfLines={1}>
          Tap a candle to start replay from there
        </Text>
        <Pressable
          onPress={onCancel}
          style={styles.cancelButton}
          accessibilityRole="button"
          accessibilityLabel="Cancel replay selection"
          hitSlop={8}
        >
          <X color={colors.textSecondary} size={iconSizes.sm} strokeWidth={2.2} />
        </Pressable>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    marginHorizontal: spacing.sm,
    marginBottom: 2,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.xs,
    borderWidth: 1,
    borderColor: colors.accentGreenBorder,
    backgroundColor: colors.backgroundPanel,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  instruction: {
    ...typography.caption,
    color: colors.textPrimary,
    flex: 1,
    fontSize: 11,
  },
  cancelButton: {
    width: 22,
    height: 22,
    borderRadius: radii.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: {
    ...typography.micro,
    color: colors.candleBearish,
    marginTop: 3,
  },
});
