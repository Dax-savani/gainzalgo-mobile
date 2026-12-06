import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Candle } from '../types/market';
import type { AggregateTrade } from './aggregateTrades';
import {
  appendTradesToSession,
  createTradeReplaySession,
  skipToNextCandleBoundary,
  stepMarketWindow,
  stepOneTrade,
  visibleCandlesFromTradeSession,
} from './tradeReplayEngine';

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

function trade(
  id: number,
  price: number,
  quantity: number,
  timestampMs: number,
): AggregateTrade {
  return { id, price, quantity, timestampMs, isBuyerMaker: false };
}

describe('tradeReplayEngine', () => {
  it('builds progressive OHLC from aggregate trades without future leakage', () => {
    // Selected completed candle opens at t=0; trade playback starts at t=60s.
    const base = [candle(0, 100)];
    let session = createTradeReplaySession({
      timeframe: '1m',
      baseCandles: base,
      startCandleTimeSec: 0,
      endTimeMs: 119_999,
      trades: [
        trade(1, 101, 0.5, 60_000),
        trade(2, 105, 0.5, 60_100),
        trade(3, 99, 1, 60_200),
        trade(4, 200, 9, 180_000),
      ],
    });

    session = stepOneTrade(session);
    session = stepOneTrade(session);
    session = stepOneTrade(session);
    const visible = visibleCandlesFromTradeSession(session);
    const forming = visible[visible.length - 1];
    assert.equal(forming.time, 60);
    assert.equal(forming.open, 101);
    assert.equal(forming.high, 105);
    assert.equal(forming.low, 99);
    assert.equal(forming.close, 99);
    assert.equal(forming.volume, 2);
    assert.equal(session.processedCount, 3);
    assert.equal(
      visible.some((item) => item.close === 200),
      false,
    );
  });

  it('advances market-time windows and skip closes the candle boundary', () => {
    let session = createTradeReplaySession({
      timeframe: '1m',
      baseCandles: [candle(0, 10)],
      startCandleTimeSec: 0,
      endTimeMs: 119_999,
      trades: [
        trade(1, 11, 1, 60_100),
        trade(2, 12, 1, 70_000),
        trade(3, 13, 1, 100_000),
        trade(4, 14, 1, 115_000),
      ],
    });

    session = stepMarketWindow(session, 50);
    assert.equal(session.processedCount, 0);

    session = stepMarketWindow(session, 50_000);
    assert.ok(session.processedCount >= 2);

    session = skipToNextCandleBoundary(session);
    const visible = visibleCandlesFromTradeSession(session);
    assert.ok(visible.length >= 2);
    assert.equal(visible[visible.length - 1].isClosed !== false, true);
  });

  it('deduplicates appended trades and preserves millisecond ordering', () => {
    let session = createTradeReplaySession({
      timeframe: '1m',
      baseCandles: [candle(0)],
      startCandleTimeSec: 0,
      endTimeMs: 119_999,
      trades: [trade(1, 10, 1, 60_000)],
    });
    session = appendTradesToSession(session, [
      trade(1, 10, 1, 60_000),
      trade(3, 12, 1, 60_000),
      trade(2, 11, 1, 60_000),
    ]);
    assert.deepEqual(
      session.trades.map((item) => item.id),
      [1, 2, 3],
    );
  });
});
