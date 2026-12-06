import type { Candle } from '../types/market';

export interface AggregateTrade {
  /** Aggregate trade ID. */
  id: number;
  price: number;
  quantity: number;
  /** Event time in Unix milliseconds. */
  timestampMs: number;
  isBuyerMaker: boolean;
}

/**
 * Deduplicate by aggregate trade ID and sort ascending by timestamp, then ID.
 * Identical timestamps remain deterministic via ID ordering.
 */
export function normalizeAggregateTrades(
  trades: AggregateTrade[],
): AggregateTrade[] {
  const byId = new Map<number, AggregateTrade>();
  for (const trade of trades) {
    if (!Number.isFinite(trade.id) || trade.id < 0) {
      continue;
    }
    if (!Number.isFinite(trade.price) || !Number.isFinite(trade.quantity)) {
      continue;
    }
    if (trade.quantity < 0 || !Number.isFinite(trade.timestampMs)) {
      continue;
    }
    byId.set(trade.id, trade);
  }

  return Array.from(byId.values()).sort((a, b) => {
    if (a.timestampMs !== b.timestampMs) {
      return a.timestampMs - b.timestampMs;
    }
    return a.id - b.id;
  });
}

/**
 * Floor a millisecond timestamp to a candle open time in Unix seconds.
 * Weekly bars follow Binance Spot Monday 00:00 UTC alignment.
 */
export function candleOpenTimeSec(
  timestampMs: number,
  timeframeSeconds: number,
): number {
  if (timeframeSeconds === 604_800) {
    const date = new Date(timestampMs);
    const day = date.getUTCDay(); // 0 Sun … 1 Mon
    const daysSinceMonday = (day + 6) % 7;
    const mondayMs = Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() - daysSinceMonday,
      0,
      0,
      0,
      0,
    );
    return Math.floor(mondayMs / 1000);
  }

  const openMs =
    Math.floor(timestampMs / (timeframeSeconds * 1000)) *
    timeframeSeconds *
    1000;
  return Math.floor(openMs / 1000);
}

/**
 * Apply one aggregate trade into a forming candle without using future data.
 * Volume is summed from aggregate quantities (not double-counted per trade id).
 */
export function applyAggregateTradeToCandle(
  candle: Candle | null,
  trade: AggregateTrade,
  openTimeSec: number,
): Candle {
  if (!candle || candle.time !== openTimeSec) {
    return {
      time: openTimeSec,
      open: trade.price,
      high: trade.price,
      low: trade.price,
      close: trade.price,
      volume: trade.quantity,
    };
  }

  return {
    time: candle.time,
    open: candle.open,
    high: Math.max(candle.high, trade.price),
    low: Math.min(candle.low, trade.price),
    close: trade.price,
    volume: candle.volume + trade.quantity,
  };
}

/**
 * Build chart candles from normalized aggregate trades up to `untilMs` inclusive.
 * Trades after `untilMs` are ignored so future information cannot leak.
 */
export function buildCandlesFromAggregateTrades(
  trades: AggregateTrade[],
  timeframeSeconds: number,
  untilMs: number,
): Candle[] {
  const ordered = normalizeAggregateTrades(trades);
  const candles: Candle[] = [];
  let current: Candle | null = null;

  for (const trade of ordered) {
    if (trade.timestampMs > untilMs) {
      break;
    }
    const openTime = candleOpenTimeSec(trade.timestampMs, timeframeSeconds);
    if (!current || current.time !== openTime) {
      if (current) {
        candles.push(current);
      }
      current = applyAggregateTradeToCandle(null, trade, openTime);
    } else {
      current = applyAggregateTradeToCandle(current, trade, openTime);
    }
  }

  if (current) {
    candles.push(current);
  }
  return candles;
}
