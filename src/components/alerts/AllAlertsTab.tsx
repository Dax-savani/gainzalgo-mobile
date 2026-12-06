import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Search } from 'lucide-react-native';

import { PRIMARY_CHART_TIMEFRAMES, TIMEFRAME_LABELS } from '../../constants/market';
import {
  colors,
  iconSizes,
  radii,
  spacing,
  typography,
} from '../../constants/theme';
import type { AlertRule } from '../../types/alerts';
import type { ChartTimeframe } from '../../types/chart';
import { DEMO_STRATEGY_LABEL, type AlertSignalFilter } from '../../types/signals';
import { signalFilterLabel } from '../../utils/alertValidation';
import { CompactDropdown } from '../common/CompactDropdown';
import { SegmentedControl } from '../common/SegmentedControl';

interface AllAlertsTabProps {
  rule: AlertRule | null;
  dirty: boolean;
  saving: boolean;
  hasEmail: boolean;
  hasDiscord: boolean;
  hasWebhook: boolean;
  onEnsureRule: () => void;
  onRemoveRule: () => void;
  onChangeTimeframe: (timeframe: ChartTimeframe) => void;
  onChangeSide: (side: AlertSignalFilter) => void;
  onChangeChannel: (channel: keyof AlertRule['channels'], enabled: boolean) => void;
  onSave: () => void;
  onDiscard: () => void;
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

export function AllAlertsTab({
  rule,
  dirty,
  saving,
  hasEmail,
  hasDiscord,
  hasWebhook,
  onEnsureRule,
  onRemoveRule,
  onChangeTimeframe,
  onChangeSide,
  onChangeChannel,
  onSave,
  onDiscard,
}: AllAlertsTabProps) {
  return (
    <View style={styles.root}>
      <Text style={styles.label}>ADD INSTRUMENT</Text>
      <View style={styles.searchWrap}>
        <Search color={colors.textSecondary} size={iconSizes.sm} />
        <TextInput
          style={styles.search}
          editable={false}
          value="BTC/USDT"
          accessibilityLabel="Instrument search"
        />
      </View>
      <Text style={styles.help}>Single-pair demo · BTC/USDT only (1 / 1)</Text>

      {rule ? (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.symbolRow}>
              <View style={styles.btcIcon}>
                <Text style={styles.btcIconText}>₿</Text>
              </View>
              <Text style={styles.symbol}>BTC/USDT</Text>
            </View>
            <Pressable onPress={onRemoveRule} accessibilityRole="button">
              <Text style={styles.remove}>Remove</Text>
            </Pressable>
          </View>

          <View style={styles.fieldsRow}>
            <View style={styles.field}>
              <Text style={styles.meta}>TF</Text>
              <CompactDropdown
                value={rule.timeframe}
                options={TF_OPTIONS}
                onChange={onChangeTimeframe}
                accessibilityLabel="Alert timeframe"
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.meta}>Strategy</Text>
              <View style={styles.strategyBox}>
                <Text style={styles.strategy} numberOfLines={1}>
                  {DEMO_STRATEGY_LABEL}
                </Text>
              </View>
            </View>
          </View>

          <Text style={styles.meta}>Side</Text>
          <SegmentedControl
            value={rule.side}
            options={SIDE_OPTIONS}
            onChange={onChangeSide}
          />

          <Text style={styles.meta}>Channels</Text>
          <View style={styles.channelRow}>
            <ChannelChip
              label="Email"
              value={rule.channels.email}
              available={hasEmail}
              onChange={(value) => onChangeChannel('email', value)}
            />
            <ChannelChip
              label="Discord"
              value={rule.channels.discord}
              available={hasDiscord}
              onChange={(value) => onChangeChannel('discord', value)}
            />
            <ChannelChip
              label="Webhook"
              value={rule.channels.webhook}
              available={hasWebhook}
              onChange={(value) => onChangeChannel('webhook', value)}
            />
          </View>
        </View>
      ) : (
        <Pressable style={styles.addButton} onPress={onEnsureRule}>
          <Text style={styles.addText}>Add BTC/USDT</Text>
        </Pressable>
      )}

      <View style={styles.footer}>
        <Text style={styles.count}>{rule ? '1 / 1' : '0 / 1'}</Text>
        <View style={styles.actions}>
          {dirty ? (
            <Pressable onPress={onDiscard} accessibilityRole="button">
              <Text style={styles.discardText}>Discard</Text>
            </Pressable>
          ) : null}
          <Pressable
            style={[styles.save, (!dirty || saving) && styles.saveDisabled]}
            onPress={onSave}
            disabled={!dirty || saving}
            accessibilityRole="button"
            accessibilityLabel="Save alerts"
          >
            <Text style={styles.saveText}>{saving ? '…' : 'Save'}</Text>
          </Pressable>
        </View>
      </View>

      {dirty ? (
        <Text style={styles.unsaved}>You have unsaved changes.</Text>
      ) : null}
    </View>
  );
}

function ChannelChip({
  label,
  value,
  available,
  onChange,
}: {
  label: string;
  value: boolean;
  available: boolean;
  onChange: (value: boolean) => void;
}) {
  const active = value && available;
  return (
    <Pressable
      style={[
        styles.chip,
        active && styles.chipActive,
        !available && styles.chipDisabled,
      ]}
      disabled={!available}
      onPress={() => onChange(!value)}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  label: {
    ...typography.micro,
    color: colors.textSecondary,
    letterSpacing: 0.6,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radii.xs,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.backgroundInput,
  },
  search: {
    flex: 1,
    paddingVertical: 7,
    color: colors.textPrimary,
    fontSize: 12,
  },
  help: { ...typography.micro, color: colors.textSecondary },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radii.sm,
    padding: spacing.sm,
    gap: 8,
    backgroundColor: colors.backgroundInput,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  symbolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  btcIcon: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F7931A',
  },
  btcIconText: {
    color: '#0C0C0E',
    fontSize: 11,
    fontWeight: '700',
  },
  symbol: { ...typography.label, color: colors.textPrimary, fontWeight: '700' },
  remove: {
    ...typography.micro,
    color: colors.candleBearish,
    fontWeight: '600',
  },
  fieldsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  field: { flex: 1, gap: 4, minWidth: 0 },
  meta: { ...typography.micro, color: colors.textSecondary },
  strategyBox: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radii.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.backgroundPanel,
  },
  strategy: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  channelRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.backgroundPanel,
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
  addButton: {
    borderWidth: 1,
    borderColor: colors.accentGreenBorder,
    borderRadius: radii.xs,
    paddingVertical: 9,
    alignItems: 'center',
  },
  addText: { ...typography.label, color: colors.accentGreen, fontWeight: '700' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  count: { ...typography.micro, color: colors.textSecondary },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  discardText: {
    ...typography.caption,
    color: colors.textSecondary,
    textDecorationLine: 'underline',
  },
  save: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.xs,
    backgroundColor: colors.accentGreen,
  },
  saveDisabled: { opacity: 0.4 },
  saveText: {
    ...typography.label,
    color: colors.textOnAccent,
    fontWeight: '700',
  },
  unsaved: {
    ...typography.micro,
    color: colors.accentGreen,
    fontWeight: '600',
  },
});
