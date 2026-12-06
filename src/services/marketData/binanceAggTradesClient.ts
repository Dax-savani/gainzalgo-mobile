import { DEMO_INSTRUMENT_SYMBOL, BINANCE_REST_BASE_URL } from './config';
import { createMarketDataError } from './errors';
import {
  normalizeAggregateTrades,
  type AggregateTrade,
} from '../../utils/aggregateTrades';

const AGG_TRADES_PATH = '/api/v3/aggTrades';
export const AGG_TRADES_MAX_LIMIT = 1000;
/** Soft cap for an in-memory Replay trade buffer. */
export const AGG_TRADES_BUFFER_CAP = 5000;
/** Default historical fetch window when paging by time (ms). */
export const AGG_TRADES_CHUNK_MS = 60_000;

interface FetchAggTradesParams {
  startTimeMs?: number;
  endTimeMs?: number;
  fromId?: number;
  limit?: number;
  signal?: AbortSignal;
}

interface RawAggTrade {
  a: number;
  p: string;
  q: string;
  T: number;
  m: boolean;
}

function parseAggTrade(raw: RawAggTrade): AggregateTrade {
  return {
    id: raw.a,
    price: Number(raw.p),
    quantity: Number(raw.q),
    timestampMs: raw.T,
    isBuyerMaker: raw.m,
  };
}

/**
 * Fetch Binance public compressed aggregate trades for BTCUSDT.
 * Supports startTime/endTime and fromId pagination (not both time+fromId together
 * beyond Binance rules — prefer fromId after the first page).
 */
export async function fetchAggregateTrades(
  params: FetchAggTradesParams = {},
): Promise<AggregateTrade[]> {
  const limit = Math.min(
    Math.max(params.limit ?? AGG_TRADES_MAX_LIMIT, 1),
    AGG_TRADES_MAX_LIMIT,
  );
  const search = new URLSearchParams({
    symbol: DEMO_INSTRUMENT_SYMBOL,
    limit: String(limit),
  });

  if (params.fromId != null) {
    search.set('fromId', String(params.fromId));
  } else {
    if (params.startTimeMs != null) {
      search.set('startTime', String(params.startTimeMs));
    }
    if (params.endTimeMs != null) {
      search.set('endTime', String(params.endTimeMs));
    }
  }

  const url = `${BINANCE_REST_BASE_URL}${AGG_TRADES_PATH}?${search.toString()}`;

  let response: Response;
  try {
    response = await fetch(url, { signal: params.signal });
  } catch {
    if (params.signal?.aborted) {
      throw createMarketDataError(
        'NETWORK',
        'Aggregate-trade request cancelled.',
        false,
      );
    }
    throw createMarketDataError(
      'NETWORK',
      'No internet connection or market-data host unreachable.',
      true,
    );
  }

  if (!response.ok) {
    throw createMarketDataError(
      'HTTP',
      response.status === 429
        ? 'Market-data rate limit reached. Please retry shortly.'
        : 'Unable to load historical aggregate trades.',
      response.status === 429 || response.status >= 500,
    );
  }

  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) {
    throw createMarketDataError(
      'PARSE',
      'Received invalid aggregate-trade response.',
      false,
    );
  }

  const parsed = payload.map((row) => parseAggTrade(row as RawAggTrade));
  return normalizeAggregateTrades(parsed);
}

export interface FetchAggTradesChunkResult {
  trades: AggregateTrade[];
  /** True when this page was short or hit endTime — caller may stop paging. */
  exhausted: boolean;
}

/**
 * Load one bounded historical aggregate-trade chunk for Replay.
 * Uses startTime/endTime for the first page, then fromId for continuation.
 */
export async function fetchAggregateTradesChunk(options: {
  startTimeMs: number;
  endTimeMs: number;
  fromId?: number;
  limit?: number;
  signal?: AbortSignal;
}): Promise<FetchAggTradesChunkResult> {
  const limit = options.limit ?? AGG_TRADES_MAX_LIMIT;
  const trades = await fetchAggregateTrades(
    options.fromId != null
      ? {
          fromId: options.fromId,
          limit,
          signal: options.signal,
        }
      : {
          startTimeMs: options.startTimeMs,
          endTimeMs: Math.min(
            options.endTimeMs,
            options.startTimeMs + AGG_TRADES_CHUNK_MS,
          ),
          limit,
          signal: options.signal,
        },
  );

  const inRange = trades.filter(
    (trade) =>
      trade.timestampMs >= options.startTimeMs &&
      trade.timestampMs <= options.endTimeMs,
  );

  return {
    trades: inRange,
    exhausted:
      inRange.length === 0 ||
      inRange.length < limit ||
      (inRange[inRange.length - 1]?.timestampMs ?? 0) >= options.endTimeMs,
  };
}
