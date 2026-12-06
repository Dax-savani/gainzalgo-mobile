import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isRecipientPermitted } from './rateLimitPolicy.js';
import {
  alertEventSchema,
  emailSchema,
  isEmailAllowed,
} from './validation.js';

describe('validation', () => {
  it('validates emails and allowlist', () => {
    assert.equal(emailSchema.parse('Test@Example.com'), 'test@example.com');
    assert.throws(() => emailSchema.parse('not-an-email'));
    assert.equal(isEmailAllowed('a@b.com', new Set(['a@b.com'])), true);
    assert.equal(isEmailAllowed('a@b.com', new Set()), false);
    assert.equal(
      isRecipientPermitted({
        email: 'free@gmail.com',
        mode: 'public',
        allowlist: new Set(),
      }),
      true,
    );
  });

  it('accepts eligible alert payloads and rejects replay/bootstrap', () => {
    const base = {
      eventId: 'BTCUSDT:15m:demo-ema-9-21:buy:1700000000',
      symbol: 'BTCUSDT',
      timeframe: '15m',
      strategyId: 'demo-ema-9-21',
      side: 'buy',
      candleTime: 1_700_000_000,
      signalPrice: 65000,
      generatedAt: Date.now(),
      isDemoStrategy: true,
    };
    assert.equal(alertEventSchema.parse(base).side, 'buy');
    assert.throws(() =>
      alertEventSchema.parse({ ...base, isReplay: true }),
    );
  });
});
