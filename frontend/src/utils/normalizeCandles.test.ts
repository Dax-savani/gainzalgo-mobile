import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Candle } from '../types/market';
import { normalizeCandles } from './normalizeCandles';

describe('normalizeCandles', () => {
  it('sorts, deduplicates, and keeps valid OHLC rows', () => {
    const input: Candle[] = [
      {
        time: 200,
        open: 2,
        high: 3,
        low: 1,
        close: 2.5,
        volume: 10,
      },
      {
        time: 100,
        open: 1,
        high: 2,
        low: 0.5,
        close: 1.5,
        volume: 8,
      },
      {
        time: 200,
        open: 2,
        high: 4,
        low: 1,
        close: 3,
        volume: 12,
      },
    ];

    const normalized = normalizeCandles(input);
    assert.deepEqual(
      normalized.map((candle) => candle.time),
      [100, 200],
    );
    assert.equal(normalized[1].close, 3);
    assert.equal(normalized[1].volume, 12);
  });

  it('rejects invalid OHLC relationships', () => {
    assert.throws(() =>
      normalizeCandles([
        {
          time: 1,
          open: 10,
          high: 9,
          low: 8,
          close: 9,
          volume: 1,
        },
      ]),
    );
  });
});
