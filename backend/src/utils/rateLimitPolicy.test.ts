import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  canSendToVerifiedRecipient,
  dayWindowId,
  hourWindowId,
  isLimitExceeded,
  isRecipientPermitted,
} from './rateLimitPolicy.js';

describe('rateLimitPolicy', () => {
  it('defaults allowlist mode to reject empty allowlists and unknown recipients', () => {
    assert.equal(
      isRecipientPermitted({
        email: 'user@example.com',
        mode: 'allowlist',
        allowlist: new Set(),
      }),
      false,
    );
    assert.equal(
      isRecipientPermitted({
        email: 'user@example.com',
        mode: 'allowlist',
        allowlist: new Set(['other@example.com']),
      }),
      false,
    );
    assert.equal(
      isRecipientPermitted({
        email: 'User@Example.com',
        mode: 'allowlist',
        allowlist: new Set(['user@example.com']),
      }),
      true,
    );
  });

  it('allows any non-empty address in public mode', () => {
    assert.equal(
      isRecipientPermitted({
        email: 'anyone@gmail.com',
        mode: 'public',
        allowlist: new Set(),
      }),
      true,
    );
    assert.equal(
      isRecipientPermitted({
        email: '  ',
        mode: 'public',
        allowlist: new Set(),
      }),
      false,
    );
  });

  it('blocks unverified or allowlist-blocked delivery targets', () => {
    assert.equal(
      canSendToVerifiedRecipient({
        mode: 'public',
        allowlist: new Set(),
        verifiedEmail: null,
      }),
      false,
    );
    assert.equal(
      canSendToVerifiedRecipient({
        mode: 'public',
        allowlist: new Set(),
        verifiedEmail: 'ok@example.com',
      }),
      true,
    );
    assert.equal(
      canSendToVerifiedRecipient({
        mode: 'allowlist',
        allowlist: new Set(['ok@example.com']),
        verifiedEmail: 'ok@example.com',
      }),
      true,
    );
    assert.equal(
      canSendToVerifiedRecipient({
        mode: 'allowlist',
        allowlist: new Set(['ok@example.com']),
        verifiedEmail: 'other@example.com',
      }),
      false,
    );
  });

  it('detects exceeded counters and builds stable window ids', () => {
    assert.equal(isLimitExceeded(3, 3), false);
    assert.equal(isLimitExceeded(4, 3), true);
    const now = new Date('2026-12-06T16:45:00.000Z');
    assert.equal(dayWindowId(now), '2026-12-06');
    assert.equal(hourWindowId(now), '2026-12-06T16');
  });

  it('supports switching back to allowlist mode semantics', () => {
    const allowlist = new Set(['kept@example.com']);
    assert.equal(
      isRecipientPermitted({
        email: 'new@example.com',
        mode: 'public',
        allowlist,
      }),
      true,
    );
    assert.equal(
      isRecipientPermitted({
        email: 'new@example.com',
        mode: 'allowlist',
        allowlist,
      }),
      false,
    );
    assert.equal(
      isRecipientPermitted({
        email: 'kept@example.com',
        mode: 'allowlist',
        allowlist,
      }),
      true,
    );
  });
});
