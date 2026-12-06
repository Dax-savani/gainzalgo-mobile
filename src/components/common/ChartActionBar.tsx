import { Bell, History } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  colors,
  iconSizes,
  spacing,
  typography,
} from '../../constants/theme';

interface ChartActionBarProps {
  onReplayPress?: () => void;
  onAlertsPress?: () => void;
  replayDisabled?: boolean;
  replayActive?: boolean;
  alertsActive?: boolean;
}

export function ChartActionBar({
  onReplayPress,
  onAlertsPress,
  replayDisabled = false,
  replayActive = false,
  alertsActive = false,
}: ChartActionBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        { paddingBottom: Math.max(insets.bottom, spacing.xs) },
      ]}
      accessibilityRole="summary"
      accessibilityLabel="Replay and Alerts"
    >
      <View style={styles.row}>
        <Pressable
          style={styles.item}
          onPress={onReplayPress}
          disabled={replayDisabled || !onReplayPress}
          accessibilityRole="button"
          accessibilityLabel={replayActive ? 'Replay active' : 'Enter replay'}
          accessibilityState={{ disabled: replayDisabled || !onReplayPress }}
        >
          <History
            color={replayActive ? colors.accentGreen : colors.textSecondary}
            size={iconSizes.md}
            strokeWidth={2}
          />
          <Text
            style={[styles.title, replayActive && styles.titleActive]}
          >
            Replay
          </Text>
        </Pressable>

        <View style={styles.divider} />

        <Pressable
          style={styles.item}
          onPress={onAlertsPress}
          disabled={!onAlertsPress}
          accessibilityRole="button"
          accessibilityLabel={alertsActive ? 'Alerts open' : 'Open alerts'}
          accessibilityState={{ disabled: !onAlertsPress }}
        >
          <Bell
            color={alertsActive ? colors.accentGreen : colors.textSecondary}
            size={iconSizes.md}
            strokeWidth={2}
          />
          <Text style={[styles.title, alertsActive && styles.titleActive]}>
            Alerts
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.backgroundMain,
    paddingHorizontal: spacing.sm,
    paddingTop: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 36,
  },
  item: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    backgroundColor: colors.border,
  },
  title: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
    fontSize: 11,
  },
  titleActive: {
    color: colors.accentGreen,
  },
});
