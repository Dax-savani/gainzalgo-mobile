import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BINANCE_INTERVAL_BY_TIMEFRAME } from '../../constants/market';
import { parseBinanceKlineMessage, parseBinanceKlineTuple } from './parseKlines';
import type { BinanceKlineTuple } from './types';

describe('parseBinanceKlineTuple', () => {
  it('converts millisecond open/close times to seconds once', () => {
    const row: BinanceKlineTuple = [
      1_700_000_000_000,
      '42000.1',
      '42100.5',
      '41900.2',
      '42050.9',
      '12.345',
      1_700_000_059_999,
      '0',
      10,
      '0',
      '0',
      '0',
    ];

    const candle = parseBinanceKlineTuple(row);
    assert.equal(candle.time, 1_700_000_000);
    assert.equal(candle.closeTime, 1_700_000_059);
    assert.equal(candle.open, 42000.1);
    assert.equal(candle.high, 42100.5);
    assert.equal(candle.low, 41900.2);
    assert.equal(candle.close, 42050.9);
    assert.equal(candle.volume, 12.345);
  });
});

describe('parseBinanceKlineMessage', () => {
  it('parses websocket kline payloads', () => {
    const candle = parseBinanceKlineMessage({
      e: 'kline',
      E: 1,
      s: 'BTCUSDT',
      k: {
        t: 1_700_000_000_000,
        T: 1_700_000_059_999,
        s: 'BTCUSDT',
        i: '1m',
        o: '1',
        h: '2',
        l: '0.5',
        c: '1.5',
        v: '3',
        x: false,
      },
    });

    assert.equal(candle.time, 1_700_000_000);
    assert.equal(candle.isClosed, false);
    assert.equal(candle.close, 1.5);
  });
});

describe('timeframe mapping', () => {
  it('maps chart intervals to Binance kline intervals', () => {
    assert.equal(BINANCE_INTERVAL_BY_TIMEFRAME['1m'], '1m');
    assert.equal(BINANCE_INTERVAL_BY_TIMEFRAME['15m'], '15m');
    assert.equal(BINANCE_INTERVAL_BY_TIMEFRAME['1h'], '1h');
    assert.equal(BINANCE_INTERVAL_BY_TIMEFRAME['4h'], '4h');
    assert.equal(BINANCE_INTERVAL_BY_TIMEFRAME['1d'], '1d');
    assert.equal(BINANCE_INTERVAL_BY_TIMEFRAME['1w'], '1w');
  });
});
