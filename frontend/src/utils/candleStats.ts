import type { CandleStats } from '../types/chart';
import type { Candle } from '../types/market';

export function getCandleStats(
  candle: Candle,
  previousClose?: number,
): CandleStats {
  const baseline = previousClose ?? candle.open;
  const change = candle.close - baseline;
  const changePercent = baseline === 0 ? 0 : (change / baseline) * 100;

  return {
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close,
    volume: candle.volume,
    change,
    changePercent,
    time: candle.time,
  };
}

export function findCandleByTime(
  candles: Candle[],
  time: number | null | undefined,
): Candle | null {
  if (time == null) {
    return null;
  }
  for (let i = candles.length - 1; i >= 0; i -= 1) {
    if (candles[i].time === time) {
      return candles[i];
    }
  }
  return null;
}

export function formatPrice(value: number): string {
  if (!Number.isFinite(value)) {
    return '—';
  }
  if (value >= 1000) {
    return value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
}

export function formatVolume(value: number): string {
  if (!Number.isFinite(value)) {
    return '—';
  }
  if (value >= 1000) {
    return `${(value / 1000).toFixed(2)}K`;
  }
  return value.toFixed(2);
}

export function formatSignedChange(value: number): string {
  const abs = formatPrice(Math.abs(value));
  if (value > 0) {
    return `+${abs}`;
  }
  if (value < 0) {
    return `-${abs}`;
  }
  return abs;
}

export function formatSignedPercent(value: number): string {
  const abs = Math.abs(value).toFixed(2);
  if (value > 0) {
    return `+${abs}%`;
  }
  if (value < 0) {
    return `-${abs}%`;
  }
  return `${abs}%`;
}
