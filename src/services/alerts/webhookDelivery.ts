import { isValidHttpsUrl } from '../../utils/alertValidation';
import type { DemoSignal } from '../../types/signals';
import type { DeliveryResult } from './discordDelivery';

export function buildWebhookPayload(signal: DemoSignal, eventId: string) {
  return {
    eventId,
    symbol: signal.symbol,
    timeframe: signal.timeframe,
    strategy: signal.strategyId,
    strategyLabel: signal.strategyLabel,
    side: signal.side,
    candleTime: signal.candleTime,
    signalPrice: signal.signalPrice,
    generatedAt: signal.generatedAt,
    source: 'gainzalgo-mobile-demo',
    isDemoStrategy: true as const,
  };
}

export async function sendGenericWebhook(options: {
  webhookUrl: string;
  signal: DemoSignal;
  eventId: string;
  isTest?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<DeliveryResult> {
  const url = options.webhookUrl.trim();
  if (!isValidHttpsUrl(url)) {
    return {
      ok: false,
      status: 'unavailable',
      message: 'Webhook URL is invalid or unavailable.',
    };
  }

  const payload = {
    ...buildWebhookPayload(options.signal, options.eventId),
    isTest: options.isTest === true,
  };

  const fetchFn = options.fetchImpl ?? fetch;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    const response = await fetchFn(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-GainzAlgo-Demo': '1',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (response.status === 429) {
      return {
        ok: false,
        status: 'rate_limited',
        message: 'Webhook rate limit reached. Retry later.',
        httpStatus: 429,
      };
    }
    if (!response.ok) {
      return {
        ok: false,
        status: 'failed',
        message: `Webhook delivery failed (${response.status}).`,
        httpStatus: response.status,
      };
    }
    return {
      ok: true,
      status: 'success',
      message: 'Webhook delivery succeeded.',
      httpStatus: response.status,
    };
  } catch {
    return {
      ok: false,
      status: 'failed',
      message: 'Webhook delivery network error or unsafe redirect.',
    };
  }
}
