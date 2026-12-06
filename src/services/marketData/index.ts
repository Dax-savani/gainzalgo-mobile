/**
 * Market-data service surface.
 *
 * Provider: Binance public Spot market data only.
 * Instrument: BTCUSDT.
 *
 * This module must never silently invent candles.
 */

export {
  BINANCE_KLINES_PATH,
  BINANCE_REST_BASE_URL,
  BINANCE_WS_BASE_URL,
  DEFAULT_KLINES_LIMIT,
  DEMO_INSTRUMENT_SYMBOL,
  KLINES_MAX_LIMIT,
  MAX_LIVE_CANDLES,
  RECONNECT_BASE_MS,
  RECONNECT_MAX_MS,
  STALE_STREAM_MS,
} from './config';
export {
  fetchHistoricalKlines,
  fetchHistoricalKlinesRange,
} from './binanceRestClient';
export {
  AGG_TRADES_BUFFER_CAP,
  AGG_TRADES_CHUNK_MS,
  AGG_TRADES_MAX_LIMIT,
  fetchAggregateTrades,
  fetchAggregateTradesChunk,
} from './binanceAggTradesClient';
export { createBinanceKlineSocket } from './binanceWsClient';
export { MarketDataServiceError, createMarketDataError } from './errors';
export {
  parseBinanceKlineMessage,
  parseBinanceKlineTuple,
} from './parseKlines';
export type {
  BinanceKlineStreamMessage,
  BinanceKlineTuple,
  FetchKlinesParams,
  KlineSocketClient,
  KlineSocketHandlers,
} from './types';
