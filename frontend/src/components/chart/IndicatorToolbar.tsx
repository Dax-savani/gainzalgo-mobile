import { useState } from 'react';
import {
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Bell,
  CircleHelp,
  Eye,
  MoreHorizontal,
  Settings,
  X,
} from 'lucide-react-native';

import {
  colors,
  iconSizes,
  radii,
  spacing,
  typography,
} from '../../constants/theme';
import {
  DEMO_STRATEGY_DISCLOSURE,
  DEMO_STRATEGY_LABEL,
} from '../../types/signals';

interface IndicatorToolbarProps {
  onOpenAlerts?: () => void;
  visible?: boolean;
  onClose?: () => void;
}

/**
 * Compact indicator chrome. Active strategy is EMA 9/21 (not proprietary V2 Alpha).
 */
export function IndicatorToolbar({
  onOpenAlerts,
  visible = true,
  onClose,
}: IndicatorToolbarProps) {
  const [infoOpen, setInfoOpen] = useState(false);
  const [hidden, setHidden] = useState(false);

  if (!visible || hidden) {
    return null;
  }

  return (
    <>
      <View
        style={styles.root}
        accessibilityRole="summary"
        accessibilityLabel={`${DEMO_STRATEGY_LABEL} indicator toolbar`}
      >
        <View style={styles.bar}>
          <View style={styles.left}>
            <View style={styles.statusDot} />
            <Text style={styles.product} numberOfLines={1}>
              {DEMO_STRATEGY_LABEL}
            </Text>
            <Pressable
              onPress={() => setInfoOpen(true)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Strategy information"
            >
              <CircleHelp color={colors.textSecondary} size={iconSizes.xs} />
            </Pressable>
          </View>

          <View style={styles.right}>
            <Eye color={colors.textSecondary} size={iconSizes.sm} strokeWidth={2} />
            <Settings
              color={colors.textSecondary}
              size={iconSizes.sm}
              strokeWidth={2}
            />
            <Pressable
              onPress={() => {
                setHidden(true);
                onClose?.();
              }}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Hide indicator toolbar"
            >
              <X color={colors.textSecondary} size={iconSizes.sm} strokeWidth={2} />
            </Pressable>
            <Pressable
              onPress={onOpenAlerts}
              disabled={!onOpenAlerts}
              accessibilityRole="button"
              accessibilityLabel="Open alerts"
              hitSlop={8}
            >
              <Bell
                color={onOpenAlerts ? colors.textPrimary : colors.textSecondary}
                size={iconSizes.sm}
                strokeWidth={2}
              />
            </Pressable>
            <MoreHorizontal
              color={colors.textSecondary}
              size={iconSizes.sm}
              strokeWidth={2}
            />
          </View>
        </View>
      </View>

      <Modal
        transparent
        visible={infoOpen}
        animationType="fade"
        onRequestClose={() => setInfoOpen(false)}
      >
        <Pressable style={styles.infoBackdrop} onPress={() => setInfoOpen(false)}>
          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>Strategy</Text>
            <Text style={styles.infoBody}>{DEMO_STRATEGY_DISCLOSURE}</Text>
            <Text style={styles.infoBody}>
              BUY when EMA(9) crosses above EMA(21). SELL when EMA(9) crosses
              below EMA(21). Evaluation uses completed Binance candles only.
            </Text>
            <Text style={styles.infoBody}>
              Charts powered by TradingView Lightweight Charts™ (Apache-2.0).
            </Text>
            <Pressable
              onPress={() => {
                void Linking.openURL('https://www.tradingview.com/');
              }}
              accessibilityRole="link"
              accessibilityLabel="TradingView website"
              accessibilityHint="Opens tradingview.com in the browser"
            >
              <Text style={styles.attributionLink}>
                TradingView — tradingview.com
              </Text>
            </Pressable>
            <Pressable
              style={styles.infoClose}
              onPress={() => setInfoOpen(false)}
              accessibilityRole="button"
            >
              <Text style={styles.infoCloseText}>Close</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    backgroundColor: colors.backgroundMain,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 28,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.backgroundPanel,
    gap: spacing.sm,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
    flexShrink: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 99,
    backgroundColor: colors.accentGreen,
  },
  product: {
    ...typography.caption,
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 0,
  },
  infoBackdrop: {
    flex: 1,
    backgroundColor: colors.overlayStrong,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  infoCard: {
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.backgroundSecondary,
    padding: spacing.md,
    gap: spacing.sm,
  },
  infoTitle: {
    ...typography.title,
    color: colors.textPrimary,
  },
  infoBody: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  attributionLink: {
    ...typography.caption,
    color: colors.accentGreen,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  infoClose: {
    alignSelf: 'flex-end',
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radii.xs,
    backgroundColor: colors.accentGreen,
  },
  infoCloseText: {
    ...typography.label,
    color: colors.textOnAccent,
    fontWeight: '700',
  },
});
