import type { Candle, MarketConnectionStatus, Timeframe } from './market';
import type { ChartSignalMarker } from './signals';

export const CHART_TIMEFRAMES = ['1m', '15m', '1h', '4h', '1d', '1w'] as const;

export type ChartTimeframe = (typeof CHART_TIMEFRAMES)[number];

export function isChartTimeframe(value: string): value is ChartTimeframe {
  return (CHART_TIMEFRAMES as readonly string[]).includes(value);
}

export type ChartDataMode = 'live' | 'replay';

/** Compact UI connection chip states for the chart chrome. */
export type MarketUiStatus =
  | 'loading'
  | 'connecting'
  | 'live'
  | 'reconnecting'
  | 'disconnected'
  | 'unavailable'
  | 'replay';

export interface CandleStats {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  change: number;
  changePercent: number;
  time: number;
}

/**
 * How setData should adjust the visible logical range.
 * - reset: show the latest window of the new series (Replay start / exit / TF load)
 * - follow: keep the latest bar visible without resetting user zoom width
 * - preserve: never touch the time scale (default for non-structural updates)
 */
export type ChartDataViewMode = 'reset' | 'follow' | 'preserve';

/** React Native → WebView */
export type ChartBridgeOutboundMessage =
  | {
      type: 'setData';
      candles: Candle[];
      timeframe: Timeframe;
      view?: ChartDataViewMode;
    }
  | { type: 'updateCandle'; candle: Candle }
  | { type: 'appendCandle'; candle: Candle }
  | { type: 'reset' }
  | { type: 'resize'; width: number; height: number }
  | { type: 'setSelectionMarker'; time: number | null }
  | { type: 'setSignalMarkers'; markers: ChartSignalMarker[] };

/** WebView → React Native */
export type ChartBridgeInboundMessage =
  | { type: 'ready' }
  | { type: 'candleSelect'; time: number | null; candle: Candle | null }
  | { type: 'crosshairMove'; time: number | null; candle: Candle | null }
  | { type: 'error'; message: string };

export interface TradingChartHandle {
  setData: (candles: Candle[], view?: ChartDataViewMode) => void;
  updateCandle: (candle: Candle) => void;
  appendCandle: (candle: Candle) => void;
  reset: () => void;
  setSelectionMarker: (time: number | null) => void;
  setSignalMarkers: (markers: ChartSignalMarker[]) => void;
}

export function toMarketUiStatus(
  status: MarketConnectionStatus,
  options: {
    isLoading: boolean;
    hasFreshLiveEvent: boolean;
    hasError: boolean;
    hasCandles: boolean;
  },
): MarketUiStatus {
  if (options.isLoading) {
    return 'loading';
  }
  if (options.hasError && !options.hasCandles) {
    return 'unavailable';
  }
  if (status === 'reconnecting') {
    return 'reconnecting';
  }
  if (status === 'connecting') {
    return 'connecting';
  }
  if (status === 'connected' && options.hasFreshLiveEvent) {
    return 'live';
  }
  if (status === 'connected') {
    return 'connecting';
  }
  if (status === 'error' || status === 'disconnected' || status === 'idle') {
    return options.hasCandles ? 'disconnected' : 'unavailable';
  }
  return 'unavailable';
}
