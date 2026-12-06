export type Timeframe =
  | '1m'
  | '3m'
  | '5m'
  | '15m'
  | '30m'
  | '1h'
  | '2h'
  | '4h'
  | '1d'
  | '1w';

export type AssetSymbol = 'BTCUSDT';

export interface SupportedInstrument {
  symbol: AssetSymbol;
  displaySymbol: string;
  label: string;
  baseAsset: string;
  quoteAsset: string;
}

export interface SelectedMarket {
  symbol: AssetSymbol;
  label: string;
  timeframe: Timeframe;
}

/**
 * Shared candle model for chart demo data and future Binance integration.
 * `time` / `closeTime` are Unix timestamps in **seconds** (UTC).
 */
export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  closeTime?: number;
  isClosed?: boolean;
}

export type MarketConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'error';

export type MarketDataSource = 'binance-live' | 'binance-historical' | 'demo-labelled';

export interface MarketDataError {
  code: 'NETWORK' | 'HTTP' | 'PARSE' | 'UNSUPPORTED' | 'UNKNOWN';
  message: string;
  retryable: boolean;
}
