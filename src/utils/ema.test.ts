import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { emaSeries, lastEma } from './ema';

describe('ema', () => {
  it('computes a deterministic EMA series with warm-up nulls', () => {
    const values = [10, 11, 12, 13, 14, 15, 16, 17, 18];
    const series = emaSeries(values, 3);
    assert.equal(series[0], null);
    assert.equal(series[1], null);
    assert.ok(series[2] != null);
    assert.equal(Number(series[2]?.toFixed(4)), 11);
    assert.equal(lastEma(values, 3)?.toFixed(4), series[series.length - 1]?.toFixed(4));
  });
});
