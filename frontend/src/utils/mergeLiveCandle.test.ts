import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Candle } from '../types/market';
import { applyLiveCandle, mergeCandleSeries } from './mergeLiveCandle';

function candle(partial: Partial<Candle> & Pick<Candle, 'time' | 'close'>): Candle {
  const close = partial.close;
  const open = partial.open ?? close;
  return {
    time: partial.time,
    open,
    high: partial.high ?? Math.max(open, close),
    low: partial.low ?? Math.min(open, close),
    close,
    volume: partial.volume ?? 1,
    isClosed: partial.isClosed,
  };
}

describe('applyLiveCandle', () => {
  it('updates the current candle in place', () => {
    const existing = [candle({ time: 100, close: 10 }), candle({ time: 200, close: 11 })];
    const result = applyLiveCandle(
      existing,
      candle({ time: 200, open: 11, close: 12, volume: 5 }),
      100,
    );
    assert.equal(result.action, 'update');
    if (result.action !== 'update') {
      return;
    }
    assert.equal(result.candles.length, 2);
    assert.equal(result.candle.close, 12);
    assert.equal(result.candles[1].volume, 5);
  });

  it('appends a newer candle and prevents duplicates', () => {
    const existing = [candle({ time: 100, close: 10 })];
    const appended = applyLiveCandle(
      existing,
      candle({ time: 200, close: 11 }),
      100,
    );
    assert.equal(appended.action, 'append');

    const duplicate = applyLiveCandle(
      appended.action === 'append' ? appended.candles : existing,
      candle({ time: 200, close: 11, volume: 1 }),
      100,
    );
    assert.equal(duplicate.action, 'ignore');
  });

  it('ignores out-of-order updates', () => {
    const existing = [candle({ time: 200, close: 11 })];
    const result = applyLiveCandle(
      existing,
      candle({ time: 100, close: 9 }),
      100,
    );
    assert.equal(result.action, 'ignore');
  });

  it('does not let an older live event overwrite a newer historical tip', () => {
    const historicalTip = [
      candle({ time: 100, close: 10 }),
      candle({ time: 300, open: 12, close: 13, volume: 20 }),
    ];
    const staleLiveEvent = candle({
      time: 200,
      open: 11,
      close: 11.5,
      volume: 5,
    });
    const result = applyLiveCandle(historicalTip, staleLiveEvent, 100);
    assert.equal(result.action, 'ignore');
    assert.equal(historicalTip[historicalTip.length - 1].time, 300);
    assert.equal(historicalTip[historicalTip.length - 1].close, 13);
  });
});

describe('mergeCandleSeries', () => {
  it('reconciles historical gap candles by timestamp', () => {
    const existing = [candle({ time: 100, close: 10 }), candle({ time: 200, close: 11 })];
    const incoming = [
      candle({ time: 200, close: 12, volume: 9 }),
      candle({ time: 300, close: 13 }),
    ];
    const merged = mergeCandleSeries(existing, incoming, 100);
    assert.deepEqual(
      merged.map((item) => item.time),
      [100, 200, 300],
    );
    assert.equal(merged[1].close, 12);
    assert.equal(merged[1].volume, 9);
  });
});
