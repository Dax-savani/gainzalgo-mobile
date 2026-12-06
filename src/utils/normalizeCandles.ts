import type { Candle } from '../types/market';
import { createMarketDataError } from '../services/marketData/errors';

function isValidOhlc(candle: Candle): boolean {
  if (
    !Number.isFinite(candle.time) ||
    !Number.isFinite(candle.open) ||
    !Number.isFinite(candle.high) ||
    !Number.isFinite(candle.low) ||
    !Number.isFinite(candle.close) ||
    !Number.isFinite(candle.volume)
  ) {
    return false;
  }
  if (candle.volume < 0) {
    return false;
  }
  if (candle.high < candle.low) {
    return false;
  }
  if (candle.high < candle.open || candle.high < candle.close) {
    return false;
  }
  if (candle.low > candle.open || candle.low > candle.close) {
    return false;
  }
  return true;
}

/**
 * Sorts ascending, drops duplicates (latest wins), validates OHLC.
 * Throws when the resulting dataset is empty after validation.
 */
export function normalizeCandles(input: Candle[]): Candle[] {
  if (!Array.isArray(input) || input.length === 0) {
    throw createMarketDataError(
      'PARSE',
      'No valid candles were returned by the market-data provider.',
      true,
    );
  }

  const byTime = new Map<number, Candle>();
  for (const candle of input) {
    if (!isValidOhlc(candle)) {
      continue;
    }
    byTime.set(candle.time, candle);
  }

  const normalized = Array.from(byTime.values()).sort((a, b) => a.time - b.time);
  if (normalized.length === 0) {
    throw createMarketDataError(
      'PARSE',
      'Market-data candles failed OHLC validation.',
      true,
    );
  }

  return normalized;
}

export function boundCandleHistory(
  candles: Candle[],
  maxCandles: number,
): Candle[] {
  if (candles.length <= maxCandles) {
    return candles;
  }
  return candles.slice(candles.length - maxCandles);
}

export function isValidLiveCandle(candle: Candle): boolean {
  return isValidOhlc(candle);
}
