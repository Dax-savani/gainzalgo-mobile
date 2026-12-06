import { StyleSheet, Text, View } from 'react-native';

import { SUPPORTED_INSTRUMENT, TIMEFRAME_LABELS } from '../../constants/market';
import { colors, spacing, typography } from '../../constants/theme';
import type { CandleStats, MarketUiStatus } from '../../types/chart';
import type { Timeframe } from '../../types/market';
import type { ReplayDataMode } from '../../types/replay';
import {
  formatPrice,
  formatSignedChange,
  formatSignedPercent,
  formatVolume,
} from '../../utils/candleStats';

interface ChartStatusLineProps {
  timeframe: Timeframe;
  stats: CandleStats | null;
  uiStatus: MarketUiStatus;
  replayMode?: ReplayDataMode | null;
  inspecting?: boolean;
}

function statusLabel(status: MarketUiStatus): string {
  switch (status) {
    case 'loading':
      return 'LOADING';
    case 'connecting':
      return 'CONNECTING';
    case 'live':
      return 'LIVE';
    case 'replay':
      return 'REPLAY';
    case 'reconnecting':
      return 'RECONNECTING';
    case 'disconnected':
      return 'DISCONNECTED';
    case 'unavailable':
      return 'UNAVAILABLE';
    default:
      return 'DISCONNECTED';
  }
}

function statusColor(status: MarketUiStatus): string {
  if (status === 'live' || status === 'replay') {
    return colors.accentGreen;
  }
  if (status === 'unavailable' || status === 'disconnected') {
    return colors.candleBearish;
  }
  return colors.textSecondary;
}

export function ChartStatusLine({
  timeframe,
  stats,
  uiStatus,
  replayMode = null,
  inspecting = false,
}: ChartStatusLineProps) {
  const isUp = (stats?.change ?? 0) >= 0;
  const changeColor = isUp ? colors.candleBullish : colors.candleBearish;
  const modeLabel =
    replayMode === 'aggregate-trade'
      ? 'TRADES'
      : replayMode === 'candle'
        ? 'CANDLES'
        : null;

  return (
    <View style={styles.root}>
      <View style={styles.row}>
        <Text style={styles.symbol}>{SUPPORTED_INSTRUMENT.displaySymbol}</Text>
        <Text style={styles.timeframe}>{TIMEFRAME_LABELS[timeframe]}</Text>
        <View style={styles.statusChip}>
          <View
            style={[styles.statusDot, { backgroundColor: statusColor(uiStatus) }]}
          />
          <Text style={[styles.statusChipText, { color: statusColor(uiStatus) }]}>
            {statusLabel(uiStatus)}
          </Text>
        </View>
        {uiStatus === 'replay' && modeLabel ? (
          <Text style={styles.modeHint}>
            {modeLabel}
            {inspecting ? ' · inspect' : ''}
          </Text>
        ) : null}
      </View>

      {stats ? (
        <View style={styles.ohlcRow}>
          <OhlcItem label="O" value={formatPrice(stats.open)} />
          <OhlcItem label="H" value={formatPrice(stats.high)} />
          <OhlcItem label="L" value={formatPrice(stats.low)} />
          <OhlcItem
            label="C"
            value={formatPrice(stats.close)}
            emphasisColor={changeColor}
          />
          <Text style={[styles.change, { color: changeColor }]} numberOfLines={1}>
            {formatSignedChange(stats.change)} ({formatSignedPercent(stats.changePercent)})
          </Text>
          <Text style={styles.volume} numberOfLines={1}>
            Vol {formatVolume(stats.volume)}
          </Text>
        </View>
      ) : (
        <Text style={styles.placeholder}>
          {uiStatus === 'loading' || uiStatus === 'connecting'
            ? 'Loading…'
            : 'No candle data'}
        </Text>
      )}
    </View>
  );
}

function OhlcItem({
  label,
  value,
  emphasisColor,
}: {
  label: string;
  value: string;
  emphasisColor?: string;
}) {
  return (
    <Text style={styles.ohlcItem} numberOfLines={1}>
      <Text style={styles.ohlcLabel}>{label} </Text>
      <Text style={[styles.ohlcValue, emphasisColor ? { color: emphasisColor } : null]}>
        {value}
      </Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: spacing.sm,
    paddingTop: 4,
    paddingBottom: 2,
    gap: 2,
    backgroundColor: colors.backgroundMain,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minWidth: 0,
  },
  symbol: {
    ...typography.label,
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  timeframe: {
    ...typography.micro,
    color: colors.textSecondary,
    fontSize: 10,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.backgroundSecondary,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 99,
  },
  statusChipText: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  modeHint: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.4,
    color: colors.textSecondary,
  },
  ohlcRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.sm,
    rowGap: 1,
  },
  ohlcItem: {
    ...typography.ohlc,
  },
  ohlcLabel: {
    color: colors.textSecondary,
  },
  ohlcValue: {
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  change: {
    ...typography.ohlc,
    fontVariant: ['tabular-nums'],
  },
  volume: {
    ...typography.ohlc,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  placeholder: {
    ...typography.micro,
    color: colors.textSecondary,
  },
});
