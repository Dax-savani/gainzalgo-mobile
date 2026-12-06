import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Candle } from '../types/market';
import {
  detectEmaCrossovers,
  filterSignalsBySide,
} from './signalEngine';

function candle(time: number, close: number, isClosed = true): Candle {
  return {
    time,
    open: close,
    high: close,
    low: close,
    close,
    volume: 1,
    isClosed,
  };
}

describe('signalEngine', () => {
  it('detects BUY and SELL EMA crossovers on completed candles', () => {
    // Flat warm-up, sharp rally (BUY), then sharp sell-off (SELL).
    const warm = Array.from({ length: 25 }, (_, i) => candle(i, 100));
    const rally = Array.from({ length: 15 }, (_, i) =>
      candle(25 + i, 100 + (i + 1) * 5),
    );
    const dump = Array.from({ length: 15 }, (_, i) =>
      candle(40 + i, 175 - (i + 1) * 6),
    );
    const signals = detectEmaCrossovers([...warm, ...rally, ...dump], '15m', {
      nowMs: 1_700_000_000_000,
    });
    assert.ok(signals.some((signal) => signal.side === 'buy'));
    assert.ok(signals.some((signal) => signal.side === 'sell'));
    assert.ok(signals.every((signal) => signal.isDemoStrategy));
    assert.match(signals[0].strategyLabel, /EMA 9\/21/i);
    assert.equal(signals[0].isDemoStrategy, true);
  });

  it('returns no signals with insufficient history', () => {
    const candles = Array.from({ length: 10 }, (_, i) => candle(i, 100 + i));
    assert.deepEqual(detectEmaCrossovers(candles, '15m'), []);
  });

  it('filters by configured signal side', () => {
    const signals = [
      {
        side: 'buy' as const,
        symbol: 'BTCUSDT',
        timeframe: '15m' as const,
        strategyId: 'demo-ema-9-21' as const,
        strategyLabel:
          'Demo EMA 9/21 strategy — not GainzAlgo V2 Alpha' as const,
        candleTime: 1,
        signalPrice: 1,
        generatedAt: 1,
        isDemoStrategy: true as const,
      },
      {
        side: 'sell' as const,
        symbol: 'BTCUSDT',
        timeframe: '15m' as const,
        strategyId: 'demo-ema-9-21' as const,
        strategyLabel:
          'Demo EMA 9/21 strategy — not GainzAlgo V2 Alpha' as const,
        candleTime: 2,
        signalPrice: 2,
        generatedAt: 2,
        isDemoStrategy: true as const,
      },
    ];
    assert.equal(filterSignalsBySide(signals, 'buy').length, 1);
    assert.equal(filterSignalsBySide(signals, 'sell').length, 1);
    assert.equal(filterSignalsBySide(signals, 'both').length, 2);
  });
});
