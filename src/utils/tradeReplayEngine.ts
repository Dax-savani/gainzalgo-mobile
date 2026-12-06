import { TIMEFRAME_SECONDS } from '../constants/market';
import type { Candle, Timeframe } from '../types/market';
import type { ReplayIntervalId, ReplaySpeed } from '../types/replay';
import {
  getReplayIntervalDefinition,
} from './replayEngine';
import {
  applyAggregateTradeToCandle,
  candleOpenTimeSec,
  type AggregateTrade,
} from './aggregateTrades';

/** Base wall-clock delay between automatic trade-mode steps at 1x. */
export const BASE_TRADE_STEP_CADENCE_MS = 350;

export interface TradeReplaySession {
  timeframe: Timeframe;
  timeframeSeconds: number;
  /** Completed candles visible at session start (includes selected start bar). */
  baseCandles: Candle[];
  /** Fixed exclusive end of Replay market time (ms). */
  endTimeMs: number;
  /** Market time cursor (ms) — trades at/before this are eligible. */
  marketTimeMs: number;
  /** Next trade index in `trades` to process. */
  cursor: number;
  /** Processed aggregate-trade count. */
  processedCount: number;
  trades: AggregateTrade[];
  formingCandle: Candle | null;
  /** True when no further historical trades exist at/before endTimeMs. */
  reachedEnd: boolean;
}

export function createTradeReplaySession(options: {
  timeframe: Timeframe;
  baseCandles: Candle[];
  /** Open time (sec) of the selected completed start candle. */
  startCandleTimeSec: number;
  /**
   * Fixed Replay end (ms, inclusive). Typically the close of the last closed
   * historical candle in the immutable snapshot.
   */
  endTimeMs: number;
  trades?: AggregateTrade[];
}): TradeReplaySession {
  const timeframeSeconds = TIMEFRAME_SECONDS[options.timeframe];
  const startMs = (options.startCandleTimeSec + timeframeSeconds) * 1000;

  return {
    timeframe: options.timeframe,
    timeframeSeconds,
    baseCandles: options.baseCandles.map((candle) => ({ ...candle })),
    endTimeMs: Math.max(options.endTimeMs, startMs),
    marketTimeMs: startMs - 1,
    cursor: 0,
    processedCount: 0,
    trades: options.trades ? [...options.trades] : [],
    formingCandle: null,
    reachedEnd: false,
  };
}

export function visibleCandlesFromTradeSession(
  session: TradeReplaySession,
): Candle[] {
  if (!session.formingCandle) {
    return session.baseCandles;
  }
  return [...session.baseCandles, session.formingCandle];
}

export function tradeProgress(session: TradeReplaySession): {
  current: number;
  total: number;
  totalIsLoadedOnly: boolean;
} {
  return {
    current: session.processedCount,
    total: Math.max(session.trades.length, session.processedCount),
    totalIsLoadedOnly: !session.reachedEnd || session.cursor < session.trades.length,
  };
}

export function delayForTradeSpeed(speed: ReplaySpeed): number {
  return Math.max(16, Math.round(BASE_TRADE_STEP_CADENCE_MS / speed));
}

export function subsecondWindowMs(intervalId: ReplayIntervalId): number | null {
  switch (intervalId) {
    case '150ms':
      return 150;
    case '350ms':
      return 350;
    case '650ms':
      return 650;
    default:
      return null;
  }
}

export function intervalAdvanceMs(
  intervalId: ReplayIntervalId,
  timeframe: Timeframe,
): number | null {
  const definition = getReplayIntervalDefinition(intervalId);
  if (definition.kind === 'tick') {
    return null;
  }
  if (definition.kind === 'subsecond') {
    return subsecondWindowMs(intervalId);
  }
  if (definition.seconds != null) {
    return definition.seconds * 1000;
  }
  return TIMEFRAME_SECONDS[timeframe] * 1000;
}

function closeFormingIfNeeded(
  session: TradeReplaySession,
  nextOpenSec: number,
): TradeReplaySession {
  if (!session.formingCandle) {
    return session;
  }
  if (session.formingCandle.time === nextOpenSec) {
    return session;
  }
  return {
    ...session,
    baseCandles: [
      ...session.baseCandles,
      { ...session.formingCandle, isClosed: true },
    ],
    formingCandle: null,
  };
}

function applyTrade(
  session: TradeReplaySession,
  trade: AggregateTrade,
): TradeReplaySession {
  if (trade.timestampMs > session.endTimeMs) {
    return { ...session, reachedEnd: true };
  }
  const openSec = candleOpenTimeSec(trade.timestampMs, session.timeframeSeconds);
  let next = closeFormingIfNeeded(session, openSec);
  const forming = applyAggregateTradeToCandle(
    next.formingCandle,
    trade,
    openSec,
  );
  return {
    ...next,
    formingCandle: { ...forming, isClosed: false },
    cursor: next.cursor + 1,
    processedCount: next.processedCount + 1,
  };
}

/**
 * Advance one aggregate-trade record (1 tick semantics).
 */
export function stepOneTrade(session: TradeReplaySession): TradeReplaySession {
  if (session.cursor >= session.trades.length) {
    return {
      ...session,
      reachedEnd: session.reachedEnd || session.marketTimeMs >= session.endTimeMs,
    };
  }
  const trade = session.trades[session.cursor];
  if (trade.timestampMs > session.endTimeMs) {
    return { ...session, reachedEnd: true };
  }
  const next = applyTrade(session, trade);
  return {
    ...next,
    marketTimeMs: Math.max(next.marketTimeMs, trade.timestampMs),
  };
}

/**
 * Advance market time by `windowMs` and process all loaded trades in that window.
 */
export function stepMarketWindow(
  session: TradeReplaySession,
  windowMs: number,
): TradeReplaySession {
  if (windowMs <= 0) {
    return session;
  }
  const target = Math.min(session.marketTimeMs + windowMs, session.endTimeMs);
  let next = { ...session, marketTimeMs: target };
  while (next.cursor < next.trades.length) {
    const trade = next.trades[next.cursor];
    if (trade.timestampMs > target) {
      break;
    }
    if (trade.timestampMs > next.endTimeMs) {
      return { ...next, reachedEnd: true };
    }
    next = applyTrade(next, trade);
  }
  if (target >= session.endTimeMs && next.cursor >= next.trades.length) {
    next = { ...next, reachedEnd: true };
  }
  return next;
}

/**
 * Skip to the next chart candle boundary after the current forming/open candle.
 * Processes all trades required to close the current forming candle.
 */
export function skipToNextCandleBoundary(
  session: TradeReplaySession,
): TradeReplaySession {
  const currentOpen =
    session.formingCandle?.time ??
    candleOpenTimeSec(session.marketTimeMs + 1, session.timeframeSeconds);
  const boundaryMs = (currentOpen + session.timeframeSeconds) * 1000 - 1;
  const target = Math.min(boundaryMs, session.endTimeMs);
  let next = stepMarketWindow(
    { ...session, marketTimeMs: Math.min(session.marketTimeMs, target) },
    Math.max(0, target - session.marketTimeMs),
  );
  // Force-close forming candle at boundary if still open.
  if (next.formingCandle && next.formingCandle.time === currentOpen) {
    next = {
      ...next,
      baseCandles: [
        ...next.baseCandles,
        { ...next.formingCandle, isClosed: true },
      ],
      formingCandle: null,
      marketTimeMs: Math.min(boundaryMs + 1, next.endTimeMs),
    };
  }
  if (next.marketTimeMs >= next.endTimeMs) {
    next = { ...next, reachedEnd: true };
  }
  return next;
}

export function appendTradesToSession(
  session: TradeReplaySession,
  incoming: AggregateTrade[],
): TradeReplaySession {
  if (incoming.length === 0) {
    return session;
  }
  const byId = new Map<number, AggregateTrade>();
  for (const trade of session.trades) {
    byId.set(trade.id, trade);
  }
  for (const trade of incoming) {
    if (trade.timestampMs > session.endTimeMs) {
      continue;
    }
    byId.set(trade.id, trade);
  }
  const merged = Array.from(byId.values()).sort((a, b) => {
    if (a.timestampMs !== b.timestampMs) {
      return a.timestampMs - b.timestampMs;
    }
    return a.id - b.id;
  });
  // Keep cursor aligned to the same next trade id when possible.
  const nextId = session.trades[session.cursor]?.id;
  const cursor =
    nextId == null
      ? merged.length
      : Math.max(
          0,
          merged.findIndex((trade) => trade.id === nextId),
        );
  return {
    ...session,
    trades: merged,
    cursor: cursor < 0 ? session.cursor : cursor,
  };
}

export function needsTradePrefetch(
  session: TradeReplaySession,
  remainingThreshold = 50,
): boolean {
  if (session.reachedEnd) {
    return false;
  }
  return session.trades.length - session.cursor <= remainingThreshold;
}

export function nextFetchFromId(session: TradeReplaySession): number | undefined {
  if (session.trades.length === 0) {
    return undefined;
  }
  return session.trades[session.trades.length - 1].id + 1;
}

export function nextFetchStartMs(session: TradeReplaySession): number {
  if (session.trades.length === 0) {
    return Math.max(0, session.marketTimeMs);
  }
  return session.trades[session.trades.length - 1].timestampMs;
}
