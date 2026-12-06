import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PRIMARY_CHART_TIMEFRAMES, TIMEFRAME_LABELS } from '../../constants/market';
import { colors, spacing, typography } from '../../constants/theme';
import type { AlertRule } from '../../types/alerts';
import type { ChartTimeframe } from '../../types/chart';
import type { AlertSignalFilter } from '../../types/signals';
import { signalFilterLabel } from '../../utils/alertValidation';
import { CompactDropdown } from '../common/CompactDropdown';
import { SegmentedControl } from '../common/SegmentedControl';

interface ThisChartTabProps {
  rule: AlertRule | null;
  hasEmail: boolean;
  hasDiscord: boolean;
  hasWebhook: boolean;
  onChangeTimeframe: (timeframe: ChartTimeframe) => void;
  onChangeSide: (side: AlertSignalFilter) => void;
  onChangeChannel: (channel: keyof AlertRule['channels'], enabled: boolean) => void;
  onOpenDestinations: () => void;
  onOpenAllAlerts: () => void;
}

const SIDE_OPTIONS: Array<{ value: AlertSignalFilter; label: string }> = [
  { value: 'both', label: signalFilterLabel('both') },
  { value: 'buy', label: signalFilterLabel('buy') },
  { value: 'sell', label: signalFilterLabel('sell') },
];

const TF_OPTIONS = PRIMARY_CHART_TIMEFRAMES.map((tf) => ({
  value: tf,
  label: TIMEFRAME_LABELS[tf],
}));

export function ThisChartTab({
  rule,
  hasEmail,
  hasDiscord,
  hasWebhook,
  onChangeTimeframe,
  onChangeSide,
  onChangeChannel,
  onOpenDestinations,
  onOpenAllAlerts,
}: ThisChartTabProps) {
  if (!rule) {
    return (
      <Text style={styles.empty}>
        No alert on this chart. Open All alerts to add BTC/USDT.
      </Text>
    );
  }

  const hasAnyDestination = hasEmail || hasDiscord || hasWebhook;

  return (
    <View style={styles.root}>
      <Text style={styles.label}>TIMEFRAME</Text>
      <CompactDropdown
        value={rule.timeframe}
        options={TF_OPTIONS}
        onChange={onChangeTimeframe}
        accessibilityLabel="Alert timeframe"
      />

      <Text style={styles.label}>SIGNALS</Text>
      <SegmentedControl
        value={rule.side}
        options={SIDE_OPTIONS}
        onChange={onChangeSide}
        accessibilityLabel="Signal side"
      />

      <Text style={styles.label}>SEND TO</Text>
      {!hasAnyDestination ? (
        <Pressable onPress={onOpenDestinations} accessibilityRole="link">
          <Text style={styles.link}>Set up where alerts go</Text>
        </Pressable>
      ) : (
        <View style={styles.channelRow}>
          <ChannelChip
            label="Email"
            enabled={rule.channels.email}
            available={hasEmail}
            onToggle={(value) => onChangeChannel('email', value)}
          />
          <ChannelChip
            label="Discord"
            enabled={rule.channels.discord}
            available={hasDiscord}
            onToggle={(value) => onChangeChannel('discord', value)}
          />
          <ChannelChip
            label="Webhook"
            enabled={rule.channels.webhook}
            available={hasWebhook}
            onToggle={(value) => onChangeChannel('webhook', value)}
          />
        </View>
      )}
      {!hasEmail ? (
        <Pressable onPress={onOpenDestinations} accessibilityRole="link">
          <Text style={styles.link}>Verify email in Destinations</Text>
        </Pressable>
      ) : null}

      <Pressable onPress={onOpenAllAlerts} style={styles.manage}>
        <Text style={styles.manageLink}>Manage alerts</Text>
      </Pressable>
    </View>
  );
}

function ChannelChip({
  label,
  enabled,
  available,
  onToggle,
}: {
  label: string;
  enabled: boolean;
  available: boolean;
  onToggle: (value: boolean) => void;
}) {
  const active = enabled && available;
  return (
    <Pressable
      style={[
        styles.chip,
        active && styles.chipActive,
        !available && styles.chipDisabled,
      ]}
      disabled={!available}
      onPress={() => onToggle(!enabled)}
      accessibilityRole="switch"
      accessibilityState={{ checked: active, disabled: !available }}
      accessibilityLabel={label}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  empty: { ...typography.caption, color: colors.textSecondary },
  label: {
    ...typography.micro,
    color: colors.textSecondary,
    letterSpacing: 0.6,
    marginTop: 2,
  },
  channelRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.backgroundInput,
  },
  chipActive: {
    backgroundColor: colors.accentGreen,
    borderColor: colors.accentGreen,
  },
  chipDisabled: { opacity: 0.4 },
  chipText: {
    ...typography.micro,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.textOnAccent,
    fontWeight: '700',
  },
  link: {
    ...typography.caption,
    color: colors.textSecondary,
    textDecorationLine: 'underline',
  },
  manage: {
    marginTop: spacing.sm,
    alignItems: 'center',
  },
  manageLink: {
    ...typography.caption,
    color: colors.textSecondary,
    textDecorationLine: 'underline',
  },
});
