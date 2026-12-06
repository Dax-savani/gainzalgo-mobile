import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEMO_STRATEGY_DISCLOSURE,
  DEMO_STRATEGY_ID,
  DEMO_STRATEGY_LABEL,
} from '../types/signals';

describe('strategy labels', () => {
  it('keeps a concise UI label and an honest disclosure', () => {
    assert.equal(DEMO_STRATEGY_ID, 'demo-ema-9-21');
    assert.equal(DEMO_STRATEGY_LABEL, 'EMA 9/21');
    assert.match(DEMO_STRATEGY_DISCLOSURE, /not GainzAlgo V2 Alpha/i);
  });
});
