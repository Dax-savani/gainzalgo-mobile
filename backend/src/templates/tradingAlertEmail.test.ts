import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildTradingAlertEmail } from './tradingAlertEmail.js';
import { buildVerificationEmail } from './verificationEmail.js';
import { buildTestEmail } from './testEmail.js';

describe('email templates', () => {
  it('builds BUY and SELL alert emails with strategy disclosure', () => {
    const buy = buildTradingAlertEmail({
      side: 'buy',
      symbolDisplay: 'BTC/USDT',
      timeframe: '15m',
      signalPrice: 65000,
      candleTimeIso: '2026-01-01T00:00:00.000Z',
      eventId: 'evt-1',
    });
    assert.match(buy.subject, /BUY/);
    assert.match(buy.htmlContent, /19FF00/);
    assert.match(buy.htmlContent, /GainzAlgo V2 Alpha/i);

    const sell = buildTradingAlertEmail({
      side: 'sell',
      symbolDisplay: 'BTC/USDT',
      timeframe: '15m',
      signalPrice: 64000,
      candleTimeIso: '2026-01-01T00:15:00.000Z',
      eventId: 'evt-2',
    });
    assert.match(sell.subject, /SELL/);
    assert.match(sell.htmlContent, /FF0000/);
  });

  it('builds verification and test templates', () => {
    const verification = buildVerificationEmail({
      confirmUrl: 'https://example.com/verify',
      expiryMinutes: 30,
    });
    assert.match(verification.subject, /Confirm/i);
    assert.match(verification.htmlContent, /Verify email/);

    const test = buildTestEmail();
    assert.match(test.subject, /Test Email/);
    assert.match(test.htmlContent, /TEST/);
  });
});
