import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  applyAggregateTradeToCandle,
  buildCandlesFromAggregateTrades,
  candleOpenTimeSec,
  normalizeAggregateTrades,
  type AggregateTrade,
} from './aggregateTrades';

function trade(
  id: number,
  price: number,
  quantity: number,
  timestampMs: number,
): AggregateTrade {
  return {
    id,
    price,
    quantity,
    timestampMs,
    isBuyerMaker: false,
  };
}

describe('normalizeAggregateTrades', () => {
  it('deduplicates by aggregate trade ID and sorts deterministically', () => {
    const normalized = normalizeAggregateTrades([
      trade(2, 2, 1, 2000),
      trade(1, 1, 1, 1000),
      { ...trade(2, 2.5, 2, 2000), isBuyerMaker: true },
      trade(3, 3, 1, 2000),
    ]);

    assert.deepEqual(
      normalized.map((item) => item.id),
      [1, 2, 3],
    );
    assert.equal(normalized[1].price, 2.5);
    assert.equal(normalized[1].quantity, 2);
    assert.equal(normalized[2].timestampMs, 2000);
  });

  it('keeps identical timestamps ordered by aggregate trade ID', () => {
    const normalized = normalizeAggregateTrades([
      trade(30, 3, 1, 5000),
      trade(10, 1, 1, 5000),
      trade(20, 2, 1, 5000),
    ]);
    assert.deepEqual(
      normalized.map((item) => item.id),
      [10, 20, 30],
    );
  });
});

describe('aggregate trade OHLC aggregation', () => {
  it('builds forming OHLC and volume without double-counting trades', () => {
    const open = candleOpenTimeSec(60_000, 60);
    let candle = applyAggregateTradeToCandle(null, trade(1, 100, 0.5, 60_000), open);
    candle = applyAggregateTradeToCandle(candle, trade(2, 110, 0.25, 60_100), open);
    candle = applyAggregateTradeToCandle(candle, trade(3, 90, 0.25, 60_200), open);

    assert.equal(candle.open, 100);
    assert.equal(candle.high, 110);
    assert.equal(candle.low, 90);
    assert.equal(candle.close, 90);
    assert.equal(candle.volume, 1);
  });

  it('does not leak future trades beyond the cutoff timestamp', () => {
    const candles = buildCandlesFromAggregateTrades(
      [
        trade(1, 100, 1, 60_000),
        trade(2, 105, 1, 120_000),
        trade(3, 200, 9, 180_000),
      ],
      60,
      120_000,
    );

    assert.equal(candles.length, 2);
    assert.equal(candles[0].close, 100);
    assert.equal(candles[1].close, 105);
    assert.ok(candles.every((candle) => candle.close !== 200));
  });
});
