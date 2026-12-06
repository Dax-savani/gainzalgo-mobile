import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { AlertRule } from '../../types/alerts';
import type { Candle } from '../../types/market';
import { evaluateAlertRules } from './alertEvaluator';

function candle(time: number, close: number): Candle {
  return {
    time,
    open: close,
    high: close,
    low: close,
    close,
    volume: 1,
    isClosed: true,
  };
}

const rule: AlertRule = {
  id: 'rule-1',
  symbol: 'BTCUSDT',
  displaySymbol: 'BTC/USDT',
  timeframe: '15m',
  strategyId: 'demo-ema-9-21',
  side: 'both',
  channels: { email: false, discord: true, webhook: false },
};

describe('alertEvaluator', () => {
  it('does not mark historical bootstrap signals as deliverable', () => {
    const up = Array.from({ length: 40 }, (_, i) => candle(i * 900, 100 + i));
    const result = evaluateAlertRules({
      candles: up,
      timeframe: '15m',
      rules: [rule],
      recentEventIds: [],
      lastEvaluated: {},
      isReplay: false,
      isHistoricalBootstrap: true,
    });
    assert.ok(result.signals.length >= 0);
    assert.equal(result.deliverable.length, 0);
    assert.ok(result.nextLastEvaluated['rule-1:15m'] != null);
  });

  it('skips delivery while Replay is active', () => {
    const up = Array.from({ length: 40 }, (_, i) => candle(i * 900, 100 + i));
    const result = evaluateAlertRules({
      candles: up,
      timeframe: '15m',
      rules: [rule],
      recentEventIds: [],
      lastEvaluated: {},
      isReplay: true,
      isHistoricalBootstrap: false,
    });
    assert.equal(result.deliverable.length, 0);
  });

  it('ignores disabled timeframe mismatches', () => {
    const up = Array.from({ length: 40 }, (_, i) => candle(i * 900, 100 + i));
    const result = evaluateAlertRules({
      candles: up,
      timeframe: '1h',
      rules: [rule],
      recentEventIds: [],
      lastEvaluated: {},
      isReplay: false,
      isHistoricalBootstrap: false,
    });
    assert.equal(result.matched.length, 0);
  });
});
