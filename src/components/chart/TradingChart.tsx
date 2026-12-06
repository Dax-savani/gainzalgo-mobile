import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '../../constants/theme';
import type {
  ChartDataViewMode,
  MarketUiStatus,
  TradingChartHandle,
} from '../../types/chart';
import type { Candle, Timeframe } from '../../types/market';
import { ChartWebView } from './ChartWebView';

interface TradingChartProps {
  candles: Candle[];
  timeframe: Timeframe;
  uiStatus: MarketUiStatus;
  errorMessage?: string | null;
  onRetry?: () => void;
  onCrosshairCandle?: (candle: Candle | null) => void;
  onSelectedCandle?: (candle: Candle | null) => void;
  onHandleChange?: (handle: TradingChartHandle | null) => void;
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
      return 'DATA UNAVAILABLE';
    default:
      return 'DISCONNECTED';
  }
}

function statusColor(status: MarketUiStatus): string {
  switch (status) {
    case 'live':
    case 'replay':
      return colors.accentGreen;
    case 'loading':
    case 'connecting':
    case 'reconnecting':
      return colors.textSecondary;
    case 'disconnected':
    case 'unavailable':
      return colors.candleBearish;
    default:
      return colors.textSecondary;
  }
}

export const TradingChart = forwardRef<TradingChartHandle, TradingChartProps>(
  function TradingChart(
    {
      candles,
      timeframe,
      uiStatus,
      errorMessage,
      onRetry,
      onCrosshairCandle,
      onSelectedCandle,
      onHandleChange,
    },
    ref,
  ) {
    const chartRef = useRef<TradingChartHandle>(null);
    const [chartError, setChartError] = useState<string | null>(null);

    useImperativeHandle(
      ref,
      () => ({
        setData: (next, view?: ChartDataViewMode) =>
          chartRef.current?.setData(next, view),
        updateCandle: (candle) => chartRef.current?.updateCandle(candle),
        appendCandle: (candle) => chartRef.current?.appendCandle(candle),
        reset: () => chartRef.current?.reset(),
        setSelectionMarker: (time) => chartRef.current?.setSelectionMarker(time),
        setSignalMarkers: (markers) =>
          chartRef.current?.setSignalMarkers(markers),
      }),
      [],
    );

    useEffect(() => {
      onHandleChange?.(chartRef.current);
      return () => onHandleChange?.(null);
    }, [onHandleChange]);

    const handleError = useCallback((message: string) => {
      setChartError(message);
    }, []);

    const handleReady = useCallback(() => {
      setChartError(null);
      onHandleChange?.(chartRef.current);
    }, [onHandleChange]);

    const showLoadingOverlay =
      (uiStatus === 'loading' || uiStatus === 'connecting') && candles.length === 0;

    return (
      <View style={styles.root}>
        <ChartWebView
          ref={chartRef}
          candles={candles}
          timeframe={timeframe}
          onReady={handleReady}
          onError={handleError}
          onCrosshairCandle={onCrosshairCandle}
          onSelectedCandle={onSelectedCandle}
        />

        <View style={styles.statusBadge} pointerEvents="none">
          <View
            style={[
              styles.statusDot,
              { backgroundColor: statusColor(uiStatus) },
            ]}
          />
          <Text style={[styles.statusText, { color: statusColor(uiStatus) }]}>
            {statusLabel(uiStatus)}
          </Text>
        </View>

        {showLoadingOverlay ? (
          <View style={styles.loadingOverlay} pointerEvents="none">
            <ActivityIndicator color={colors.accentGreen} />
            <Text style={styles.loadingText}>Loading BTC/USDT…</Text>
          </View>
        ) : null}

        {errorMessage || chartError ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{errorMessage ?? chartError}</Text>
            {onRetry ? (
              <Pressable onPress={onRetry} hitSlop={8} style={styles.retryButton}>
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.backgroundMain,
  },
  statusBadge: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: 'rgba(21, 21, 21, 0.92)',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 99,
  },
  statusText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(12, 12, 14, 0.45)',
  },
  loadingText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  errorBanner: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    bottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.candleBearish,
    backgroundColor: 'rgba(12, 12, 14, 0.92)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  errorText: {
    ...typography.caption,
    color: colors.candleBearish,
    flex: 1,
  },
  retryButton: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  retryText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
  },
});
