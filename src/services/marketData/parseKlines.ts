import type { Candle } from '../../types/market';

import type { BinanceKlineStreamMessage, BinanceKlineTuple } from './types';
import { createMarketDataError } from './errors';

function toNumber(value: string, field: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw createMarketDataError(
      'PARSE',
      `Invalid numeric field "${field}" in Binance kline payload.`,
      false,
    );
  }
  return parsed;
}

/** Binance timestamps are milliseconds; app candles use Unix seconds. */
function msToSeconds(ms: number): number {
  return Math.floor(ms / 1000);
}

export function parseBinanceKlineTuple(
  row: BinanceKlineTuple,
  options?: { isClosed?: boolean },
): Candle {
  if (!Array.isArray(row) || row.length < 7) {
    throw createMarketDataError(
      'PARSE',
      'Binance kline row is missing required OHLC fields.',
      false,
    );
  }

  return {
    time: msToSeconds(row[0]),
    open: toNumber(row[1], 'open'),
    high: toNumber(row[2], 'high'),
    low: toNumber(row[3], 'low'),
    close: toNumber(row[4], 'close'),
    volume: toNumber(row[5], 'volume'),
    closeTime: msToSeconds(row[6]),
    isClosed: options?.isClosed ?? true,
  };
}

export function parseBinanceKlineMessage(message: BinanceKlineStreamMessage): Candle {
  const { k } = message;
  return {
    time: msToSeconds(k.t),
    open: toNumber(k.o, 'open'),
    high: toNumber(k.h, 'high'),
    low: toNumber(k.l, 'low'),
    close: toNumber(k.c, 'close'),
    volume: toNumber(k.v, 'volume'),
    closeTime: msToSeconds(k.T),
    isClosed: k.x,
  };
}
