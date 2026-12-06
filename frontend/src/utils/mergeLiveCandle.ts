import type { Candle } from '../types/market';
import { boundCandleHistory, isValidLiveCandle } from './normalizeCandles';

export type LiveCandleApplyResult =
  | { action: 'ignore' }
  | { action: 'update'; candle: Candle; candles: Candle[] }
  | { action: 'append'; candle: Candle; candles: Candle[] };

/**
 * Applies a live candle to an existing chronological series.
 * Ignores invalid, duplicate-identical, and out-of-order updates.
 */
export function applyLiveCandle(
  candles: Candle[],
  incoming: Candle,
  maxCandles: number,
): LiveCandleApplyResult {
  if (!isValidLiveCandle(incoming)) {
    return { action: 'ignore' };
  }

  if (candles.length === 0) {
    return {
      action: 'append',
      candle: incoming,
      candles: boundCandleHistory([incoming], maxCandles),
    };
  }

  const last = candles[candles.length - 1];

  if (incoming.time < last.time) {
    return { action: 'ignore' };
  }

  if (incoming.time === last.time) {
    const unchanged =
      incoming.open === last.open &&
      incoming.high === last.high &&
      incoming.low === last.low &&
      incoming.close === last.close &&
      incoming.volume === last.volume &&
      incoming.isClosed === last.isClosed;
    if (unchanged) {
      return { action: 'ignore' };
    }
    const next = candles.slice(0, -1);
    next.push(incoming);
    return {
      action: 'update',
      candle: incoming,
      candles: next,
    };
  }

  const next = boundCandleHistory([...candles, incoming], maxCandles);
  return {
    action: 'append',
    candle: incoming,
    candles: next,
  };
}

/**
 * Merges gap-fill historical candles into an existing series.
 * Newer values for the same timestamp replace older ones.
 */
export function mergeCandleSeries(
  existing: Candle[],
  incoming: Candle[],
  maxCandles: number,
): Candle[] {
  const byTime = new Map<number, Candle>();
  for (const candle of existing) {
    byTime.set(candle.time, candle);
  }
  for (const candle of incoming) {
    if (!isValidLiveCandle(candle)) {
      continue;
    }
    byTime.set(candle.time, candle);
  }
  return boundCandleHistory(
    Array.from(byTime.values()).sort((a, b) => a.time - b.time),
    maxCandles,
  );
}
