import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mergeRemoteEmailStatus } from './emailDraftMerge';

describe('mergeRemoteEmailStatus', () => {
  it('preserves an unsaved typed draft when remote status has a different email', () => {
    const merged = mergeRemoteEmailStatus({
      draftEmail: {
        address: 'new.user@example.com',
        verified: false,
        confirmationAvailable: true,
        awaitingVerification: false,
        verifiedAt: null,
      },
      savedEmail: {
        address: 'old.user@example.com',
        verified: true,
        confirmationAvailable: true,
        awaitingVerification: false,
        verifiedAt: '2026-01-01T00:00:00.000Z',
      },
      status: {
        email: 'old.user@example.com',
        verified: true,
        verifiedAt: '2026-01-01T00:00:00.000Z',
        awaitingVerification: false,
        confirmationAvailable: true,
      },
      emailEditActive: true,
    });

    assert.equal(merged.draftEmail?.address, 'new.user@example.com');
    assert.equal(merged.draftEmail?.verified, false);
    assert.equal(merged.savedEmail?.address, 'old.user@example.com');
    assert.equal(merged.savedEmail?.verified, true);
    assert.equal(merged.emailEditActive, true);
  });

  it('does not restore a cleared change-email draft from remote polling', () => {
    const merged = mergeRemoteEmailStatus({
      draftEmail: null,
      savedEmail: {
        address: 'old.user@example.com',
        verified: true,
        confirmationAvailable: true,
        awaitingVerification: false,
        verifiedAt: '2026-01-01T00:00:00.000Z',
      },
      status: {
        email: 'old.user@example.com',
        verified: true,
        awaitingVerification: false,
        confirmationAvailable: true,
      },
      emailEditActive: true,
    });

    assert.equal(merged.draftEmail, null);
    assert.equal(merged.savedEmail?.address, 'old.user@example.com');
    assert.equal(merged.emailEditActive, true);
  });

  it('ignores stale remote null responses while a newer draft is being typed', () => {
    const merged = mergeRemoteEmailStatus({
      draftEmail: {
        address: 'typing@example.com',
        verified: false,
        confirmationAvailable: true,
        awaitingVerification: false,
        verifiedAt: null,
      },
      savedEmail: null,
      status: {
        email: null,
        verified: false,
        awaitingVerification: false,
        confirmationAvailable: true,
      },
      emailEditActive: true,
    });

    assert.equal(merged.draftEmail?.address, 'typing@example.com');
    assert.equal(merged.draftEmail?.verified, false);
    assert.equal(merged.savedEmail, null);
    assert.equal(merged.emailEditActive, true);
  });

  it('adopts remote verification when the draft address matches', () => {
    const merged = mergeRemoteEmailStatus({
      draftEmail: {
        address: 'same@example.com',
        verified: false,
        confirmationAvailable: true,
        awaitingVerification: true,
        verifiedAt: null,
      },
      savedEmail: {
        address: 'same@example.com',
        verified: false,
        confirmationAvailable: true,
        awaitingVerification: true,
        verifiedAt: null,
      },
      status: {
        email: 'same@example.com',
        verified: true,
        verifiedAt: '2026-02-01T00:00:00.000Z',
        awaitingVerification: false,
        confirmationAvailable: true,
      },
      emailEditActive: true,
    });

    assert.equal(merged.draftEmail?.address, 'same@example.com');
    assert.equal(merged.draftEmail?.verified, true);
    assert.equal(merged.emailEditActive, false);
  });

  it('syncs draft from remote when the user is not editing', () => {
    const merged = mergeRemoteEmailStatus({
      draftEmail: null,
      savedEmail: null,
      status: {
        email: 'verified@example.com',
        verified: true,
        verifiedAt: '2026-03-01T00:00:00.000Z',
        awaitingVerification: false,
        confirmationAvailable: true,
      },
      emailEditActive: false,
    });

    assert.equal(merged.draftEmail?.address, 'verified@example.com');
    assert.equal(merged.draftEmail?.verified, true);
    assert.equal(merged.savedEmail?.address, 'verified@example.com');
    assert.equal(merged.emailEditActive, false);
  });
});
