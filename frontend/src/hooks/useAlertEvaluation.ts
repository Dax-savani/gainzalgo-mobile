import { useEffect, useMemo, useRef } from 'react';

import { deliverAlertEvent } from '../services/alerts/alertDelivery';
import {
  evaluateAlertRules,
  toAlertEventRecord,
} from '../services/alerts/alertEvaluator';
import { useAlertsStore } from '../store/useAlertsStore';
import type { Candle, Timeframe } from '../types/market';
import type { ChartSignalMarker } from '../types/signals';
import { demoEmaSignalEngine } from '../utils/signalEngine';

interface UseAlertEvaluationOptions {
  candles: Candle[];
  timeframe: Timeframe;
  isReplay: boolean;
}

export function useAlertEvaluation({
  candles,
  timeframe,
  isReplay,
}: UseAlertEvaluationOptions) {
  const saved = useAlertsStore((state) => state.saved);
  const hydrated = useAlertsStore((state) => state.hydrated);
  const lastEvaluated = useAlertsStore((state) => state.lastEvaluated);
  const recentEventIds = useAlertsStore((state) => state.recentEventIds);
  const setEvaluationCursor = useAlertsStore((state) => state.setEvaluationCursor);
  const pushEvent = useAlertsStore((state) => state.pushEvent);

  const bootstrappedRef = useRef<Record<string, boolean>>({});
  const deliveringRef = useRef(false);

  const markers: ChartSignalMarker[] = useMemo(() => {
    const closed = candles.filter((candle) => candle.isClosed !== false);
    return demoEmaSignalEngine.detectSignals(closed, timeframe).map((signal) => ({
      time: signal.candleTime,
      side: signal.side,
      text: signal.side === 'buy' ? 'BUY' : 'SELL',
      price: signal.signalPrice,
    }));
  }, [candles, timeframe]);

  useEffect(() => {
    if (!hydrated || candles.length === 0) {
      return;
    }

    const key = `${timeframe}`;
    const isHistoricalBootstrap = !bootstrappedRef.current[key];
    const matchingRules = saved.rules.filter(
      (rule) => rule.timeframe === timeframe && rule.symbol === 'BTCUSDT',
    );

    const evaluation = evaluateAlertRules({
      candles,
      timeframe,
      rules: matchingRules,
      recentEventIds,
      lastEvaluated,
      isReplay,
      isHistoricalBootstrap,
    });

    if (isHistoricalBootstrap) {
      bootstrappedRef.current[key] = true;
      void setEvaluationCursor(
        evaluation.nextLastEvaluated,
        evaluation.nextRecentEventIds,
      );
      return;
    }

    if (isReplay || evaluation.deliverable.length === 0 || deliveringRef.current) {
      if (
        evaluation.nextLastEvaluated !== lastEvaluated ||
        evaluation.nextRecentEventIds !== recentEventIds
      ) {
        // Still advance cursor for matched-but-skipped cases when needed.
      }
      return;
    }

    deliveringRef.current = true;
    void (async () => {
      try {
        for (const item of evaluation.deliverable) {
          const delivery = await deliverAlertEvent({
            signal: item.signal,
            rule: item.rule,
            eventId: item.eventId,
            destinations: saved.destinations.map((dest) => ({
              id: dest.id,
              kind: dest.kind,
            })),
            emailAddress: saved.email?.address ?? null,
            emailVerified: saved.email?.verified === true,
          });
          pushEvent(
            toAlertEventRecord({
              signal: item.signal,
              ruleId: item.rule.id,
              eventId: item.eventId,
              delivery,
            }),
          );
        }
        await setEvaluationCursor(
          evaluation.nextLastEvaluated,
          evaluation.nextRecentEventIds,
        );
      } finally {
        deliveringRef.current = false;
      }
    })();
  }, [
    candles,
    hydrated,
    isReplay,
    lastEvaluated,
    pushEvent,
    recentEventIds,
    saved.destinations,
    saved.email?.address,
    saved.rules,
    setEvaluationCursor,
    timeframe,
  ]);

  return { markers };
}
