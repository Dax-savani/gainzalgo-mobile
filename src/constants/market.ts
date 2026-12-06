import type { ChartTimeframe } from '../types/chart';
import type { SupportedInstrument, Timeframe } from '../types/market';

/**
 * Demo supports a single Binance Spot instrument.
 * Do not present other symbols as live/monitored chart data.
 */
export const SUPPORTED_INSTRUMENT: SupportedInstrument = {
  symbol: 'BTCUSDT',
  displaySymbol: 'BTC/USDT',
  label: 'Bitcoin / Tether',
  baseAsset: 'BTC',
  quoteAsset: 'USDT',
};

export const DEFAULT_ASSET_SYMBOL = SUPPORTED_INSTRUMENT.symbol;
export const DEFAULT_ASSET_LABEL = SUPPORTED_INSTRUMENT.displaySymbol;
export const DEFAULT_TIMEFRAME: Timeframe = '15m';

export const TIMEFRAME_LABELS: Record<Timeframe, string> = {
  '1m': '1m',
  '3m': '3m',
  '5m': '5m',
  '15m': '15m',
  '30m': '30m',
  '1h': '1h',
  '2h': '2h',
  '4h': '4h',
  '1d': '1D',
  '1w': '1W',
};

/** Primary chart selector options for Phase 2. */
export const PRIMARY_CHART_TIMEFRAMES: ChartTimeframe[] = [
  '1m',
  '15m',
  '1h',
  '4h',
  '1d',
  '1w',
];

/** Binance REST intervals (1w maps to Spot `1w`). */
export const BINANCE_INTERVAL_BY_TIMEFRAME: Record<Timeframe, string> = {
  '1m': '1m',
  '3m': '3m',
  '5m': '5m',
  '15m': '15m',
  '30m': '30m',
  '1h': '1h',
  '2h': '2h',
  '4h': '4h',
  '1d': '1d',
  '1w': '1w',
};

export const TIMEFRAME_SECONDS: Record<Timeframe, number> = {
  '1m': 60,
  '3m': 180,
  '5m': 300,
  '15m': 900,
  '30m': 1800,
  '1h': 3600,
  '2h': 7200,
  '4h': 14400,
  '1d': 86400,
  '1w': 604800,
};

export const MARKET_DATA_PROVIDER = {
  name: 'Binance Spot (public market data only)',
  restBaseUrl: 'https://data-api.binance.vision',
  wsBaseUrl: 'wss://data-stream.binance.vision',
  klinesPath: '/api/v3/klines',
} as const;
