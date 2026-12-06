import { MARKET_DATA_PROVIDER, SUPPORTED_INSTRUMENT } from '../../constants/market';

export const BINANCE_REST_BASE_URL = MARKET_DATA_PROVIDER.restBaseUrl;
export const BINANCE_WS_BASE_URL = MARKET_DATA_PROVIDER.wsBaseUrl;
export const BINANCE_KLINES_PATH = MARKET_DATA_PROVIDER.klinesPath;

export const DEMO_INSTRUMENT_SYMBOL = SUPPORTED_INSTRUMENT.symbol;

/** Chart bootstrap page size (Binance max is 1000). */
export const DEFAULT_KLINES_LIMIT = 1000;

export const KLINES_MAX_LIMIT = 1000;

/** Bound in-memory live history retained for the chart session. */
export const MAX_LIVE_CANDLES = 1500;

/** Reconnect backoff (ms). */
export const RECONNECT_BASE_MS = 1000;
export const RECONNECT_MAX_MS = 30_000;

/** Treat the stream as stale if no valid candle arrives within this window. */
export const STALE_STREAM_MS = 60_000;
