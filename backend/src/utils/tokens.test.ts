import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  generateSecureToken,
  hashToken,
  safeEqualHex,
} from './tokens.js';

describe('tokens', () => {
  it('generates unique tokens and stable hashes', () => {
    const a = generateSecureToken();
    const b = generateSecureToken();
    assert.notEqual(a, b);
    const hashA = hashToken(a, 'secret-secret-secret-secret-secret!!');
    const hashB = hashToken(a, 'secret-secret-secret-secret-secret!!');
    assert.equal(hashA, hashB);
    assert.ok(safeEqualHex(hashA, hashB));
  });
});
