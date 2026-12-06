/**
 * Exponential moving average helpers for the demonstration signal engine.
 * Deterministic for a fixed candle close series.
 */

export function emaSeries(values: number[], period: number): Array<number | null> {
  if (period <= 0) {
    throw new Error('EMA period must be positive.');
  }
  const result: Array<number | null> = Array.from(
    { length: values.length },
    () => null,
  );
  if (values.length < period) {
    return result;
  }

  let sum = 0;
  for (let i = 0; i < period; i += 1) {
    sum += values[i];
  }
  let prev = sum / period;
  result[period - 1] = prev;

  const multiplier = 2 / (period + 1);
  for (let i = period; i < values.length; i += 1) {
    prev = (values[i] - prev) * multiplier + prev;
    result[i] = prev;
  }
  return result;
}

export function lastEma(values: number[], period: number): number | null {
  const series = emaSeries(values, period);
  for (let i = series.length - 1; i >= 0; i -= 1) {
    if (series[i] != null) {
      return series[i];
    }
  }
  return null;
}
