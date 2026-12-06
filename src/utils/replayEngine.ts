import { TIMEFRAME_SECONDS } from '../constants/market';
import type { Candle, Timeframe } from '../types/market';
import {
  BASE_CANDLE_CADENCE_MS,
  REPLAY_INTERVALS,
  type ReplayIntervalId,
  type ReplayProgress,
  type ReplaySpeed,
  type ReplaySnapshot,
} from '../types/replay';

export function getReplayIntervalDefinition(id: ReplayIntervalId) {
  const found = REPLAY_INTERVALS.find((item) => item.id === id);
  if (!found) {
    throw new Error(`Unknown replay interval: ${id}`);
  }
  return found;
}

export function defaultIntervalForTimeframe(timeframe: Timeframe): ReplayIntervalId {
  const seconds = TIMEFRAME_SECONDS[timeframe];
  const match = REPLAY_INTERVALS.find(
    (item) => item.kind === 'ohlc-step' && item.seconds === seconds,
  );
  return match?.id ?? '15m';
}

/**
 * Candle-mode step size in chart bars.
 * Sub-second / tick / sub-chart intervals require aggregate-trade Replay.
 */
export function getCandleStepSize(
  timeframe: Timeframe,
  intervalId: ReplayIntervalId,
): number | null {
  const definition = getReplayIntervalDefinition(intervalId);
  if (definition.kind !== 'ohlc-step' || definition.seconds == null) {
    return null;
  }
  const chartSeconds = TIMEFRAME_SECONDS[timeframe];
  if (definition.seconds < chartSeconds) {
    return null;
  }
  if (definition.seconds % chartSeconds !== 0) {
    return null;
  }
  return definition.seconds / chartSeconds;
}

/** True when the interval must advance using historical aggregate trades. */
export function requiresAggregateTradeMode(
  timeframe: Timeframe,
  intervalId: ReplayIntervalId,
): boolean {
  const definition = getReplayIntervalDefinition(intervalId);
  if (definition.kind === 'subsecond' || definition.kind === 'tick') {
    return true;
  }
  return getCandleStepSize(timeframe, intervalId) == null;
}

export function isReplayIntervalSupported(
  timeframe: Timeframe,
  intervalId: ReplayIntervalId,
): boolean {
  // All GainzAlgo interval options are offered; trade mode covers the rest.
  void timeframe;
  void intervalId;
  return true;
}

export function unsupportedIntervalReason(
  timeframe: Timeframe,
  intervalId: ReplayIntervalId,
): string {
  if (requiresAggregateTradeMode(timeframe, intervalId)) {
    return 'Uses aggregate-trade Replay (historical trades required).';
  }
  return 'Supported in candle Replay.';
}

export function delayForSpeed(speed: ReplaySpeed): number {
  return Math.max(16, Math.round(BASE_CANDLE_CADENCE_MS / speed));
}

export function findCandleIndex(candles: Candle[], time: number): number {
  return candles.findIndex((candle) => candle.time === time);
}

/**
 * Build an immutable historical series for Replay.
 * Excludes the unfinished forming live tip (`isClosed === false`) so snapshots
 * never capture in-progress live OHLC/volume.
 */
export function prepareHistoricalCandles(candles: Candle[]): Candle[] {
  if (candles.length === 0) {
    return [];
  }
  const source =
    candles[candles.length - 1]?.isClosed === false
      ? candles.slice(0, -1)
      : candles;
  return source.map((candle) => ({ ...candle }));
}

/**
 * Starting-point convention: the selected candle becomes the last fully visible
 * bar. Position is 1-based and includes that candle.
 *
 * Example: 1000 historical candles, start index 499 → initial progress 500 / 1000.
 */
export function createReplaySnapshot(
  candles: Candle[],
  timeframe: Timeframe,
  startTime: number,
): ReplaySnapshot | null {
  const historical = prepareHistoricalCandles(candles);
  if (historical.length === 0) {
    return null;
  }
  const startIndex = findCandleIndex(historical, startTime);
  if (startIndex < 0) {
    return null;
  }
  const last = historical[historical.length - 1];
  const timeframeSeconds = TIMEFRAME_SECONDS[timeframe];
  const endTimeMs = (last.time + timeframeSeconds) * 1000 - 1;

  return {
    timeframe,
    candles: historical,
    startIndex,
    endTimeMs,
  };
}

/** True when the selected bar has at least one future closed candle to reveal. */
export function hasPlaybackHeadroom(snapshot: ReplaySnapshot): boolean {
  return snapshot.startIndex < snapshot.candles.length - 1;
}

export function visibleCandlesFromPosition(
  snapshot: ReplaySnapshot,
  position: number,
): Candle[] {
  const safePosition = clampPosition(position, snapshot.candles.length);
  return snapshot.candles.slice(0, safePosition);
}

export function clampPosition(position: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.min(total, Math.max(0, position));
}

export function initialPosition(snapshot: ReplaySnapshot): number {
  return snapshot.startIndex + 1;
}

export function getProgress(
  position: number,
  total: number,
): ReplayProgress {
  return {
    current: clampPosition(position, total),
    total,
  };
}

export function stepForward(
  position: number,
  total: number,
  stepSize: number,
): number {
  if (total <= 0 || stepSize <= 0) {
    return position;
  }
  if (position >= total) {
    return total;
  }
  return clampPosition(position + stepSize, total);
}

/**
 * Skip-forward decision (documented):
 * Pause playback and advance to the next replay-interval boundary.
 * With stepSize chart bars per interval, move forward by one full step
 * (or to the end). Remains paused after the skip.
 */
export function skipForward(
  position: number,
  total: number,
  stepSize: number,
): number {
  return stepForward(position, total, stepSize);
}

export function hasRemaining(position: number, total: number): boolean {
  return position < total;
}

export function excludeFutureCandles(
  candles: Candle[],
  startTime: number,
): Candle[] {
  return candles.filter((candle) => candle.time <= startTime);
}
