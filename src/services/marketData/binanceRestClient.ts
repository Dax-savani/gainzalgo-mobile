import { BINANCE_INTERVAL_BY_TIMEFRAME } from '../../constants/market';
import type { Candle, Timeframe } from '../../types/market';
import { normalizeCandles } from '../../utils/normalizeCandles';

import {
  BINANCE_KLINES_PATH,
  BINANCE_REST_BASE_URL,
  DEFAULT_KLINES_LIMIT,
  DEMO_INSTRUMENT_SYMBOL,
  KLINES_MAX_LIMIT,
} from './config';
import { createMarketDataError } from './errors';
import { parseBinanceKlineTuple } from './parseKlines';
import type { BinanceKlineTuple, FetchKlinesParams } from './types';

function secondsToMs(seconds: number): number {
  return Math.floor(seconds) * 1000;
}

function buildKlinesUrl(params: FetchKlinesParams): string {
  const symbol = (params.symbol ?? DEMO_INSTRUMENT_SYMBOL).toUpperCase();

  if (symbol !== DEMO_INSTRUMENT_SYMBOL) {
    throw createMarketDataError(
      'UNSUPPORTED',
      `Only ${DEMO_INSTRUMENT_SYMBOL} is supported in this demo.`,
      false,
    );
  }

  const limit = Math.min(
    Math.max(params.limit ?? DEFAULT_KLINES_LIMIT, 1),
    KLINES_MAX_LIMIT,
  );

  const search = new URLSearchParams({
    symbol,
    interval: BINANCE_INTERVAL_BY_TIMEFRAME[params.timeframe],
    limit: String(limit),
  });

  if (params.startTime != null) {
    search.set('startTime', String(secondsToMs(params.startTime)));
  }
  if (params.endTime != null) {
    search.set('endTime', String(secondsToMs(params.endTime)));
  }

  return `${BINANCE_REST_BASE_URL}${BINANCE_KLINES_PATH}?${search.toString()}`;
}

function mapHttpError(status: number) {
  if (status === 418 || status === 403) {
    return createMarketDataError(
      'HTTP',
      'Market data is unavailable from this network or region.',
      false,
    );
  }
  if (status === 429) {
    return createMarketDataError(
      'HTTP',
      'Market-data rate limit reached. Please retry shortly.',
      true,
    );
  }
  return createMarketDataError(
    'HTTP',
    'Unable to load historical market data.',
    status >= 500,
  );
}

/**
 * Fetch historical OHLC candles from Binance public market-data REST API.
 * Timestamps are normalized to Unix seconds exactly once in the parser.
 */
export async function fetchHistoricalKlines(
  params: FetchKlinesParams,
): Promise<Candle[]> {
  const url = buildKlinesUrl(params);

  let response: Response;
  try {
    response = await fetch(url, { signal: params.signal });
  } catch (error) {
    if (params.signal?.aborted) {
      throw createMarketDataError('NETWORK', 'Historical request cancelled.', false);
    }
    throw createMarketDataError(
      'NETWORK',
      'No internet connection or market-data host unreachable.',
      true,
    );
  }

  if (!response.ok) {
    throw mapHttpError(response.status);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw createMarketDataError(
      'PARSE',
      'Received invalid market-data response.',
      false,
    );
  }

  if (!Array.isArray(payload)) {
    throw createMarketDataError(
      'PARSE',
      'Received invalid market-data response.',
      false,
    );
  }

  const candles = payload.map((row) =>
    parseBinanceKlineTuple(row as BinanceKlineTuple),
  );
  const normalized = normalizeCandles(candles);

  // Latest-window requests include the still-forming bar as the final kline.
  // Mark it open so the first live WebSocket update revises it instead of
  // treating a finalized historical tip as immutable forever.
  if (params.endTime == null && normalized.length > 0) {
    const lastIndex = normalized.length - 1;
    normalized[lastIndex] = {
      ...normalized[lastIndex],
      isClosed: false,
    };
  }

  return normalized;
}

/**
 * Paginate historical klines between optional bounds (Unix seconds).
 * Useful for Replay bootstrap and reconnection gap recovery.
 */
export async function fetchHistoricalKlinesRange(options: {
  timeframe: Timeframe;
  startTimeSec: number;
  endTimeSec?: number;
  maxCandles?: number;
  signal?: AbortSignal;
}): Promise<Candle[]> {
  const maxCandles = options.maxCandles ?? KLINES_MAX_LIMIT * 3;
  const collected: Candle[] = [];
  let cursor = options.startTimeSec;

  while (collected.length < maxCandles) {
    if (options.signal?.aborted) {
      throw createMarketDataError('NETWORK', 'Historical request cancelled.', false);
    }

    const page = await fetchHistoricalKlines({
      timeframe: options.timeframe,
      startTime: cursor,
      endTime: options.endTimeSec,
      limit: KLINES_MAX_LIMIT,
      signal: options.signal,
    });

    if (page.length === 0) {
      break;
    }

    const firstTime = page[0].time;
    const lastTime = page[page.length - 1].time;

    for (const candle of page) {
      if (options.endTimeSec != null && candle.time > options.endTimeSec) {
        continue;
      }
      collected.push(candle);
    }

    if (page.length < KLINES_MAX_LIMIT) {
      break;
    }

    const nextCursor = lastTime + 1;
    if (nextCursor <= cursor || nextCursor === firstTime) {
      break;
    }
    cursor = nextCursor;

    if (options.endTimeSec != null && cursor > options.endTimeSec) {
      break;
    }
  }

  return normalizeCandles(collected).slice(-maxCandles);
}
