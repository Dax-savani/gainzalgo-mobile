import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  appendEventId,
  buildAlertEventId,
  shouldDeliverSignal,
} from './alertDeduplication';
import type { DemoSignal } from '../types/signals';

const signal: DemoSignal = {
  side: 'buy',
  symbol: 'BTCUSDT',
  timeframe: '15m',
  strategyId: 'demo-ema-9-21',
  strategyLabel: 'Demo EMA 9/21 strategy — not GainzAlgo V2 Alpha',
  candleTime: 100,
  signalPrice: 42000,
  generatedAt: 1,
  isDemoStrategy: true,
};

describe('alertDeduplication', () => {
  it('builds stable event ids and blocks duplicates / replay / bootstrap', () => {
    const eventId = buildAlertEventId(signal, 'rule-1');
    assert.match(eventId, /BTCUSDT\|15m\|demo-ema-9-21\|buy\|100\|rule-1/);

    assert.equal(
      shouldDeliverSignal({
        eventId,
        recentEventIds: [],
        lastEvaluatedCandleTime: undefined,
        candleTime: 100,
        isReplay: false,
        isHistoricalBootstrap: false,
      }),
      true,
    );
    assert.equal(
      shouldDeliverSignal({
        eventId,
        recentEventIds: [eventId],
        lastEvaluatedCandleTime: undefined,
        candleTime: 100,
        isReplay: false,
        isHistoricalBootstrap: false,
      }),
      false,
    );
    assert.equal(
      shouldDeliverSignal({
        eventId,
        recentEventIds: [],
        lastEvaluatedCandleTime: 100,
        candleTime: 100,
        isReplay: false,
        isHistoricalBootstrap: false,
      }),
      false,
    );
    assert.equal(
      shouldDeliverSignal({
        eventId,
        recentEventIds: [],
        lastEvaluatedCandleTime: undefined,
        candleTime: 100,
        isReplay: true,
        isHistoricalBootstrap: false,
      }),
      false,
    );
    assert.equal(
      shouldDeliverSignal({
        eventId,
        recentEventIds: [],
        lastEvaluatedCandleTime: undefined,
        candleTime: 100,
        isReplay: false,
        isHistoricalBootstrap: true,
      }),
      false,
    );
  });

  it('keeps a bounded recent event id list', () => {
    let ids: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      ids = appendEventId(ids, `e${i}`, 3);
    }
    assert.deepEqual(ids, ['e2', 'e3', 'e4']);
  });
});
