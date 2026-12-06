import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import type { Candle } from '../types/market';
import {
  createReplaySnapshot,
  getProgress,
  hasRemaining,
  initialPosition,
  stepForward,
} from '../utils/replayEngine';
import { useReplayStore } from './useReplayStore';

function candle(time: number, close = time): Candle {
  return {
    time,
    open: close - 1,
    high: close + 1,
    low: close - 2,
    close,
    volume: 1,
    isClosed: true,
  };
}

afterEach(() => {
  useReplayStore.getState().reset();
});

describe('useReplayStore transitions', () => {
  it('moves selecting → paused on beginSession and resets on exit', () => {
    const store = useReplayStore.getState();
    store.enterSelecting('15m');
    assert.equal(useReplayStore.getState().status, 'selecting');

    store.setCandidateTime(200);
    const snapshot = createReplaySnapshot(
      [candle(100), candle(200), candle(300)],
      '15m',
      200,
    );
    assert.ok(snapshot);
    store.beginSession(snapshot!, '15m', 'candle');

    const session = useReplayStore.getState();
    assert.equal(session.status, 'paused');
    assert.equal(session.dataMode, 'candle');
    assert.equal(session.position, initialPosition(snapshot!));
    assert.equal(session.candidateTime, 200);

    session.setStatus('playing');
    assert.equal(useReplayStore.getState().status, 'playing');

    session.setStatus('paused');
    assert.equal(useReplayStore.getState().status, 'paused');

    session.setStatus('completed');
    assert.equal(useReplayStore.getState().status, 'completed');

    useReplayStore.getState().reset();
    assert.equal(useReplayStore.getState().status, 'inactive');
    assert.equal(useReplayStore.getState().snapshot, null);
  });

  it('preserves position when speed changes during a session', () => {
    const snapshot = createReplaySnapshot(
      [candle(100), candle(200), candle(300)],
      '15m',
      100,
    );
    assert.ok(snapshot);
    useReplayStore.getState().beginSession(snapshot!, '15m', 'candle');
    useReplayStore.getState().setPosition(2);
    useReplayStore.getState().setSpeed(5);
    assert.equal(useReplayStore.getState().position, 2);
    assert.equal(useReplayStore.getState().speed, 5);
  });

  it('initializes an older start cursor and keeps controls advanceable', () => {
    const candles = Array.from({ length: 1000 }, (_, index) =>
      candle(100 + index, 1000 + index),
    );
    const snapshot = createReplaySnapshot(candles, '15m', candles[499].time);
    assert.ok(snapshot);
    useReplayStore.getState().beginSession(snapshot!, '15m', 'candle');

    const session = useReplayStore.getState();
    assert.equal(session.status, 'paused');
    assert.equal(session.position, 500);
    assert.deepEqual(
      getProgress(session.position, session.snapshot!.candles.length),
      { current: 500, total: 1000 },
    );
    assert.equal(
      hasRemaining(session.position, session.snapshot!.candles.length),
      true,
    );

    const next = stepForward(
      session.position,
      session.snapshot!.candles.length,
      1,
    );
    useReplayStore.getState().setPosition(next);
    assert.deepEqual(getProgress(next, session.snapshot!.candles.length), {
      current: 501,
      total: 1000,
    });
  });

  it('clears the completed session so reselection can start fresh', () => {
    const candles = [candle(100), candle(200), candle(300)];
    const snapshot = createReplaySnapshot(candles, '15m', 100);
    assert.ok(snapshot);
    useReplayStore.getState().beginSession(snapshot!, '15m', 'candle');
    useReplayStore.getState().setPosition(3);
    useReplayStore.getState().setStatus('completed');

    useReplayStore.getState().enterSelecting('15m');
    const selecting = useReplayStore.getState();
    assert.equal(selecting.status, 'selecting');
    assert.equal(selecting.snapshot, null);
    assert.equal(selecting.position, 0);

    const again = createReplaySnapshot(candles, '15m', 200);
    assert.ok(again);
    useReplayStore.getState().beginSession(again!, '15m', 'candle');
    assert.equal(useReplayStore.getState().position, 2);
    assert.equal(useReplayStore.getState().status, 'paused');
  });
});
