import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { resolveEmailDeliveryStatus } from './emailStatus';

describe('emailStatus', () => {
  it('marks verified only when remote verification is true', () => {
    const unverified = resolveEmailDeliveryStatus(
      'user@example.com',
      {
        configured: true,
        email: 'user@example.com',
        verified: false,
        verifiedAt: null,
        awaitingVerification: true,
        pendingExpiresAt: null,
        serviceAvailable: true,
      },
      true,
    );
    assert.equal(unverified.verified, false);
    assert.equal(unverified.phase, 'awaiting_verification');

    const verified = resolveEmailDeliveryStatus(
      'user@example.com',
      {
        configured: true,
        email: 'user@example.com',
        verified: true,
        verifiedAt: new Date().toISOString(),
        awaitingVerification: false,
        pendingExpiresAt: null,
        serviceAvailable: true,
      },
      true,
    );
    assert.equal(verified.verified, true);
    assert.equal(verified.phase, 'verified');
  });
});
