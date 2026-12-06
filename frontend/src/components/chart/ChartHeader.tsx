import { useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChartCandlestick, Ellipsis, Home } from 'lucide-react-native';

import {
  colors,
  iconSizes,
  radii,
  shadows,
  spacing,
  typography,
} from '../../constants/theme';

interface ChartHeaderProps {
  onOpenTimeframes?: () => void;
  onOpenReplay?: () => void;
  onOpenAlerts?: () => void;
  replayDisabled?: boolean;
}

export function ChartHeader({
  onOpenTimeframes,
  onOpenReplay,
  onOpenAlerts,
  replayDisabled = false,
}: ChartHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      <View style={styles.leftGroup}>
        <View style={styles.homeRef} accessibilityLabel="Home visual reference only">
          <Home color={colors.textSecondary} size={iconSizes.sm} strokeWidth={2} />
          <Text style={styles.homeLabel}>Home</Text>
        </View>

        <View style={styles.badge}>
          <View style={styles.statusDot} />
          <Text style={styles.badgeText} numberOfLines={1}>
            GainzAlgo V2 Alpha
          </Text>
        </View>
      </View>

      <View style={styles.rightGroup}>
        <Pressable
          onPress={() => setMenuOpen(true)}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel="Open chart menu"
          hitSlop={8}
        >
          <Ellipsis color={colors.textPrimary} size={iconSizes.md} strokeWidth={2} />
        </Pressable>

        <View style={styles.iconButton} accessibilityLabel="Chart type">
          <ChartCandlestick
            color={colors.textSecondary}
            size={iconSizes.md}
            strokeWidth={2}
          />
        </View>
      </View>

      <Modal
        transparent
        visible={menuOpen}
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
      >
        <Pressable
          style={[styles.backdrop, { paddingTop: insets.top + 42 }]}
          onPress={() => setMenuOpen(false)}
        >
          <View style={styles.menu}>
            <Pressable
              style={styles.menuItem}
              onPress={() => {
                setMenuOpen(false);
                onOpenTimeframes?.();
              }}
            >
              <Text style={styles.menuTitle}>Timeframe</Text>
            </Pressable>

            <View style={styles.menuDivider} />

            <Pressable
              style={styles.menuItem}
              disabled={replayDisabled || !onOpenReplay}
              onPress={() => {
                setMenuOpen(false);
                onOpenReplay?.();
              }}
            >
              <Text
                style={[
                  styles.menuTitle,
                  (replayDisabled || !onOpenReplay) && styles.menuTitleDisabled,
                ]}
              >
                Replay
              </Text>
            </Pressable>

            <View style={styles.menuDivider} />

            <Pressable
              style={styles.menuItem}
              disabled={!onOpenAlerts}
              onPress={() => {
                setMenuOpen(false);
                onOpenAlerts?.();
              }}
            >
              <Text
                style={[
                  styles.menuTitle,
                  !onOpenAlerts && styles.menuTitleDisabled,
                ]}
              >
                Alerts
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.backgroundMain,
  },
  leftGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  homeRef: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 0,
  },
  homeLabel: {
    ...typography.micro,
    color: colors.textSecondary,
    fontSize: 10,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minWidth: 0,
    maxWidth: '100%',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.accentGreenBorder,
    backgroundColor: colors.backgroundPanel,
    flexShrink: 1,
    ...shadows.accentGlow,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.accentGreen,
    flexShrink: 0,
  },
  badgeText: {
    ...typography.badge,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
    flexShrink: 0,
  },
  iconButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingHorizontal: spacing.sm,
  },
  menu: {
    width: 168,
    maxWidth: '100%',
    borderRadius: radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.backgroundSecondary,
    overflow: 'hidden',
  },
  menuItem: {
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  menuTitle: {
    ...typography.label,
    color: colors.textPrimary,
  },
  menuTitleDisabled: {
    color: colors.textSecondary,
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
});
