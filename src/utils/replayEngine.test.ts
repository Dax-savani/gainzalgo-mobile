import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Candle } from '../types/market';
import {
  createReplaySnapshot,
  delayForSpeed,
  excludeFutureCandles,
  getCandleStepSize,
  getProgress,
  hasRemaining,
  initialPosition,
  hasPlaybackHeadroom,
  isReplayIntervalSupported,
  prepareHistoricalCandles,
  requiresAggregateTradeMode,
  skipForward,
  stepForward,
  visibleCandlesFromPosition,
} from './replayEngine';

function candle(
  time: number,
  close = time,
  extras: Partial<Candle> = {},
): Candle {
  return {
    time,
    open: close - 1,
    high: close + 1,
    low: close - 2,
    close,
    volume: 1,
    isClosed: true,
    ...extras,
  };
}

function buildSeries(count: number): Candle[] {
  return Array.from({ length: count }, (_, index) =>
    candle(100 + index, 1000 + index),
  );
}

describe('replayEngine', () => {
  it('creates a snapshot using the selected candle as the last fully visible bar', () => {
    const candles = [candle(100), candle(200), candle(300), candle(400)];
    const snapshot = createReplaySnapshot(candles, '15m', 200);
    assert.ok(snapshot);
    assert.equal(snapshot?.startIndex, 1);
    assert.equal(initialPosition(snapshot!), 2);
    assert.deepEqual(
      visibleCandlesFromPosition(snapshot!, 2).map((item) => item.time),
      [100, 200],
    );
  });

  it('initializes progress from an older candle without completing Replay', () => {
    const candles = buildSeries(1000);
    const selected = candles[499];
    const snapshot = createReplaySnapshot(candles, '15m', selected.time);
    assert.ok(snapshot);
    assert.equal(snapshot!.startIndex, 499);
    const position = initialPosition(snapshot!);
    assert.equal(position, 500);
    assert.deepEqual(getProgress(position, snapshot!.candles.length), {
      current: 500,
      total: 1000,
    });
    assert.equal(hasRemaining(position, snapshot!.candles.length), true);
    assert.deepEqual(
      visibleCandlesFromPosition(snapshot!, position).map((item) => item.time),
      candles.slice(0, 500).map((item) => item.time),
    );
    assert.equal(
      visibleCandlesFromPosition(snapshot!, position).some(
        (item) => item.time === candles[500].time,
      ),
      false,
    );
  });

  it('excludes future candles beyond the starting point', () => {
    const candles = [candle(100), candle(200), candle(300)];
    assert.deepEqual(
      excludeFutureCandles(candles, 200).map((item) => item.time),
      [100, 200],
    );
  });

  it('rejects invalid starting points and empty datasets', () => {
    assert.equal(createReplaySnapshot([], '15m', 100), null);
    assert.equal(
      createReplaySnapshot([candle(100), candle(200)], '15m', 999),
      null,
    );
  });

  it('excludes the unfinished live tip from historical snapshots', () => {
    const candles = [
      candle(100),
      candle(200),
      candle(300, 300, { isClosed: false, close: 999, volume: 50 }),
    ];
    const prepared = prepareHistoricalCandles(candles);
    assert.deepEqual(
      prepared.map((item) => item.time),
      [100, 200],
    );
    assert.equal(createReplaySnapshot(candles, '15m', 300), null);
    const snapshot = createReplaySnapshot(candles, '15m', 200);
    assert.ok(snapshot);
    assert.equal(snapshot!.candles.length, 2);
    assert.equal(initialPosition(snapshot!), 2);
  });

  it('keeps the replay snapshot immutable when live candles mutate', () => {
    const live = buildSeries(10);
    live[9] = candle(109, 109, { isClosed: false, close: 42, volume: 7 });
    const snapshot = createReplaySnapshot(live, '15m', live[4].time);
    assert.ok(snapshot);

    // Mutate live tip and an earlier shared-looking row after snapshot creation.
    live[4].close = 777;
    live[4].volume = 777;
    live[9].close = 888;
    live[9].volume = 888;

    assert.equal(snapshot!.candles[4].close, 1004);
    assert.equal(snapshot!.candles[4].volume, 1);
    assert.equal(
      snapshot!.candles.some((item) => item.close === 888 || item.volume === 888),
      false,
    );
    assert.equal(
      visibleCandlesFromPosition(snapshot!, initialPosition(snapshot!)).at(-1)
        ?.close,
      1004,
    );
  });

  it('supports reselection after completion using the full historical series', () => {
    const live = buildSeries(1000);
    const first = createReplaySnapshot(live, '15m', live[900].time);
    assert.ok(first);
    let position = first!.candles.length;
    assert.equal(hasRemaining(position, first!.candles.length), false);

    // Reselection must use the complete live historical series again.
    const second = createReplaySnapshot(live, '15m', live[100].time);
    assert.ok(second);
    position = initialPosition(second!);
    assert.equal(position, 101);
    assert.deepEqual(getProgress(position, second!.candles.length), {
      current: 101,
      total: 1000,
    });
    assert.equal(hasRemaining(position, second!.candles.length), true);
  });

  it('steps and skips forward by the interval step size and clamps at the end', () => {
    assert.equal(stepForward(2, 10, 3), 5);
    assert.equal(skipForward(8, 10, 3), 10);
    assert.equal(hasRemaining(10, 10), false);
    assert.deepEqual(getProgress(5, 10), { current: 5, total: 10 });
  });

  it('never lets progress exceed the total record count', () => {
    assert.deepEqual(getProgress(99, 10), { current: 10, total: 10 });
    assert.equal(stepForward(9, 10, 5), 10);
    assert.equal(hasRemaining(10, 10), false);
  });

  it('treats end-of-replay as a clamped completed position', () => {
    const candles = [candle(100), candle(200), candle(300)];
    const snapshot = createReplaySnapshot(candles, '15m', 100);
    assert.ok(snapshot);
    const end = stepForward(initialPosition(snapshot!), candles.length, 10);
    assert.equal(end, candles.length);
    assert.deepEqual(
      visibleCandlesFromPosition(snapshot!, end).map((item) => item.time),
      [100, 200, 300],
    );
    assert.equal(hasRemaining(end, candles.length), false);
  });

  it('computes speed delays from the 350ms candle-mode base cadence', () => {
    assert.equal(delayForSpeed(1), 350);
    assert.equal(delayForSpeed(2), 175);
    assert.equal(delayForSpeed(0.5), 700);
    assert.equal(delayForSpeed(10), 35);
  });

  it('supports candle steps and routes sub-chart intervals to trade mode', () => {
    assert.equal(getCandleStepSize('15m', '15m'), 1);
    assert.equal(getCandleStepSize('15m', '45m'), 3);
    assert.equal(getCandleStepSize('15m', '1m'), null);
    assert.equal(requiresAggregateTradeMode('15m', '1tick'), true);
    assert.equal(requiresAggregateTradeMode('15m', '350ms'), true);
    assert.equal(requiresAggregateTradeMode('15m', '1m'), true);
    assert.equal(requiresAggregateTradeMode('15m', '15m'), false);
    assert.equal(isReplayIntervalSupported('15m', '1tick'), true);
    assert.equal(isReplayIntervalSupported('1w', '1W'), true);
  });

  it('rejects starting Replay on the latest completed candle', () => {
    const candles = buildSeries(10);
    const snapshot = createReplaySnapshot(
      candles,
      '15m',
      candles[candles.length - 1].time,
    );
    assert.ok(snapshot);
    assert.equal(hasPlaybackHeadroom(snapshot!), false);
  });

  it('isolates replay visible candles from the full live dataset', () => {
    const live = [candle(100), candle(200), candle(300), candle(400)];
    const snapshot = createReplaySnapshot(live, '15m', 200);
    assert.ok(snapshot);
    const visible = visibleCandlesFromPosition(
      snapshot!,
      initialPosition(snapshot!),
    );
    assert.deepEqual(
      visible.map((item) => item.time),
      [100, 200],
    );
    assert.deepEqual(
      live.map((item) => item.time),
      [100, 200, 300, 400],
    );
    live[0].close = 999;
    assert.notEqual(snapshot!.candles[0].close, 999);
  });
});
