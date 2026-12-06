import type { AlertEventRecord, AlertRule } from '../../types/alerts';
import type { Candle, Timeframe } from '../../types/market';
import type { DemoSignal } from '../../types/signals';
import {
  appendEventId,
  buildAlertEventId,
  shouldDeliverSignal,
} from '../../utils/alertDeduplication';
import {
  demoEmaSignalEngine,
  filterSignalsBySide,
} from '../../utils/signalEngine';

export interface EvaluationInput {
  candles: Candle[];
  timeframe: Timeframe;
  rules: AlertRule[];
  recentEventIds: string[];
  lastEvaluated: Record<string, number>;
  isReplay: boolean;
  isHistoricalBootstrap: boolean;
  nowMs?: number;
}

export interface EvaluationResult {
  signals: DemoSignal[];
  matched: Array<{ signal: DemoSignal; rule: AlertRule; eventId: string }>;
  deliverable: Array<{ signal: DemoSignal; rule: AlertRule; eventId: string }>;
  nextRecentEventIds: string[];
  nextLastEvaluated: Record<string, number>;
}

export function evaluateAlertRules(input: EvaluationInput): EvaluationResult {
  const closed = input.candles.filter((candle) => candle.isClosed !== false);
  const signals = demoEmaSignalEngine.detectSignals(closed, input.timeframe);
  const matched: EvaluationResult['matched'] = [];
  const deliverable: EvaluationResult['deliverable'] = [];
  let recent = [...input.recentEventIds];
  const lastEvaluated = { ...input.lastEvaluated };

  for (const rule of input.rules) {
    if (rule.symbol !== 'BTCUSDT') {
      continue;
    }
    if (rule.timeframe !== input.timeframe) {
      continue;
    }
    const filtered = filterSignalsBySide(signals, rule.side);
    for (const signal of filtered) {
      const eventId = buildAlertEventId(signal, rule.id);
      matched.push({ signal, rule, eventId });

      const key = `${rule.id}:${rule.timeframe}`;
      const canDeliver = shouldDeliverSignal({
        eventId,
        recentEventIds: recent,
        lastEvaluatedCandleTime: lastEvaluated[key],
        candleTime: signal.candleTime,
        isReplay: input.isReplay,
        isHistoricalBootstrap: input.isHistoricalBootstrap,
      });
      if (canDeliver) {
        deliverable.push({ signal, rule, eventId });
        recent = appendEventId(recent, eventId);
        lastEvaluated[key] = Math.max(
          lastEvaluated[key] ?? 0,
          signal.candleTime,
        );
      }
    }
  }

  // Even when not delivering, advance baselines for the latest closed candle
  // so reconnect/bootstrap does not flood destinations.
  if (closed.length > 0 && input.isHistoricalBootstrap) {
    const tip = closed[closed.length - 1].time;
    for (const rule of input.rules) {
      if (rule.timeframe !== input.timeframe) {
        continue;
      }
      const key = `${rule.id}:${rule.timeframe}`;
      lastEvaluated[key] = Math.max(lastEvaluated[key] ?? 0, tip);
    }
  }

  return {
    signals,
    matched,
    deliverable,
    nextRecentEventIds: recent,
    nextLastEvaluated: lastEvaluated,
  };
}

export function toAlertEventRecord(options: {
  signal: DemoSignal;
  ruleId: string;
  eventId: string;
  delivery: AlertEventRecord['delivery'];
  note?: string;
}): AlertEventRecord {
  return {
    eventId: options.eventId,
    signal: options.signal,
    ruleId: options.ruleId,
    delivery: options.delivery,
    createdAt: Date.now(),
    note: options.note,
  };
}
