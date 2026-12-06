import type { DemoSignal } from '../types/signals';

export function buildAlertEventId(signal: DemoSignal, ruleId: string): string {
  return [
    signal.symbol,
    signal.timeframe,
    signal.strategyId,
    signal.side,
    String(signal.candleTime),
    ruleId,
  ].join('|');
}

export function shouldDeliverSignal(options: {
  eventId: string;
  recentEventIds: readonly string[];
  lastEvaluatedCandleTime: number | undefined;
  candleTime: number;
  isReplay: boolean;
  isHistoricalBootstrap: boolean;
}): boolean {
  if (options.isReplay || options.isHistoricalBootstrap) {
    return false;
  }
  if (options.recentEventIds.includes(options.eventId)) {
    return false;
  }
  if (
    options.lastEvaluatedCandleTime != null &&
    options.candleTime <= options.lastEvaluatedCandleTime
  ) {
    return false;
  }
  return true;
}

export function appendEventId(
  recentEventIds: string[],
  eventId: string,
  limit = 200,
): string[] {
  const next = [...recentEventIds.filter((id) => id !== eventId), eventId];
  if (next.length <= limit) {
    return next;
  }
  return next.slice(next.length - limit);
}
