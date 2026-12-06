import type {
  ChartBridgeInboundMessage,
  ChartBridgeOutboundMessage,
} from '../types/chart';
import type { Candle } from '../types/market';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isCandle(value: unknown): value is Candle {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value.time === 'number' &&
    typeof value.open === 'number' &&
    typeof value.high === 'number' &&
    typeof value.low === 'number' &&
    typeof value.close === 'number' &&
    typeof value.volume === 'number'
  );
}

export function parseInboundChartMessage(
  raw: string,
): ChartBridgeInboundMessage | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isRecord(parsed) || typeof parsed.type !== 'string') {
    return null;
  }

  switch (parsed.type) {
    case 'ready':
      return { type: 'ready' };
    case 'error':
      if (typeof parsed.message !== 'string') {
        return null;
      }
      return { type: 'error', message: parsed.message };
    case 'candleSelect':
    case 'crosshairMove': {
      const time =
        parsed.time === null
          ? null
          : typeof parsed.time === 'number'
            ? parsed.time
            : null;
      const candle =
        parsed.candle === null
          ? null
          : isCandle(parsed.candle)
            ? parsed.candle
            : null;
      if (parsed.time !== null && typeof parsed.time !== 'number') {
        return null;
      }
      if (parsed.candle !== null && !isCandle(parsed.candle)) {
        return null;
      }
      return { type: parsed.type, time, candle };
    }
    default:
      return null;
  }
}

export function serializeOutboundChartMessage(
  message: ChartBridgeOutboundMessage,
): string {
  return JSON.stringify(message);
}
