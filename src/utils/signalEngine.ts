import type { Candle, Timeframe } from '../types/market';
import {
  DEMO_STRATEGY_ID,
  DEMO_STRATEGY_LABEL,
  type AlertSignalFilter,
  type DemoSignal,
  type SignalSide,
} from '../types/signals';
import { emaSeries } from './ema';

export const DEMO_FAST_EMA = 9;
export const DEMO_SLOW_EMA = 21;

export interface SignalEngine {
  id: typeof DEMO_STRATEGY_ID;
  label: typeof DEMO_STRATEGY_LABEL;
  detectSignals(candles: Candle[], timeframe: Timeframe): DemoSignal[];
}

function closes(candles: Candle[]): number[] {
  return candles.map((candle) => candle.close);
}

function matchesFilter(side: SignalSide, filter: AlertSignalFilter): boolean {
  if (filter === 'both') {
    return true;
  }
  return filter === side;
}

/**
 * Demo EMA 9/21 crossover engine.
 * BUY when fast crosses above slow; SELL when fast crosses below slow.
 * Evaluates completed candles only (caller must pass closed bars).
 */
export function detectEmaCrossovers(
  candles: Candle[],
  timeframe: Timeframe,
  options?: {
    fastPeriod?: number;
    slowPeriod?: number;
    symbol?: string;
    nowMs?: number;
  },
): DemoSignal[] {
  const fastPeriod = options?.fastPeriod ?? DEMO_FAST_EMA;
  const slowPeriod = options?.slowPeriod ?? DEMO_SLOW_EMA;
  const symbol = options?.symbol ?? 'BTCUSDT';
  const nowMs = options?.nowMs ?? Date.now();

  if (candles.length < slowPeriod + 1) {
    return [];
  }

  const values = closes(candles);
  const fast = emaSeries(values, fastPeriod);
  const slow = emaSeries(values, slowPeriod);
  const signals: DemoSignal[] = [];

  for (let i = 1; i < candles.length; i += 1) {
    const prevFast = fast[i - 1];
    const prevSlow = slow[i - 1];
    const currFast = fast[i];
    const currSlow = slow[i];
    if (
      prevFast == null ||
      prevSlow == null ||
      currFast == null ||
      currSlow == null
    ) {
      continue;
    }

    let side: SignalSide | null = null;
    if (prevFast <= prevSlow && currFast > currSlow) {
      side = 'buy';
    } else if (prevFast >= prevSlow && currFast < currSlow) {
      side = 'sell';
    }
    if (!side) {
      continue;
    }

    signals.push({
      side,
      symbol,
      timeframe,
      strategyId: DEMO_STRATEGY_ID,
      strategyLabel: DEMO_STRATEGY_LABEL,
      candleTime: candles[i].time,
      signalPrice: candles[i].close,
      generatedAt: nowMs,
      isDemoStrategy: true,
    });
  }

  return signals;
}

export function filterSignalsBySide(
  signals: DemoSignal[],
  filter: AlertSignalFilter,
): DemoSignal[] {
  return signals.filter((signal) => matchesFilter(signal.side, filter));
}

export function latestClosedCandleSignal(
  candles: Candle[],
  timeframe: Timeframe,
): DemoSignal | null {
  const closed = candles.filter((candle) => candle.isClosed !== false);
  const signals = detectEmaCrossovers(closed, timeframe);
  return signals.length > 0 ? signals[signals.length - 1] : null;
}

export const demoEmaSignalEngine: SignalEngine = {
  id: DEMO_STRATEGY_ID,
  label: DEMO_STRATEGY_LABEL,
  detectSignals(candles, timeframe) {
    const closed = candles.filter((candle) => candle.isClosed !== false);
    return detectEmaCrossovers(closed, timeframe);
  },
};
