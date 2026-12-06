import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  computeFollowLogicalRange,
  computeResetLogicalRange,
} from './chartViewport';

describe('chartViewport', () => {
  it('resets the visible window onto the latest bars with right padding', () => {
    assert.deepEqual(computeResetLogicalRange(100, 48, 4), {
      from: 52,
      to: 103,
    });
    assert.deepEqual(computeResetLogicalRange(10, 48, 4), {
      from: 0,
      to: 13,
    });
    assert.equal(computeResetLogicalRange(0), null);
  });

  it('follows only when the latest bar leaves the current window', () => {
    const current = { from: 10, to: 58 };
    assert.deepEqual(computeFollowLogicalRange(50, current, 4), current);
    assert.deepEqual(computeFollowLogicalRange(70, current, 4), {
      from: 25,
      to: 73,
    });
  });
});
