import { isValidDiscordWebhookUrl } from '../../utils/alertValidation';
import type { DemoSignal } from '../../types/signals';

export interface DeliveryResult {
  ok: boolean;
  status: 'success' | 'failed' | 'unavailable' | 'rate_limited';
  message: string;
  httpStatus?: number;
}

export async function sendDiscordAlert(options: {
  webhookUrl: string;
  signal: DemoSignal;
  isTest?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<DeliveryResult> {
  const url = options.webhookUrl.trim();
  if (!isValidDiscordWebhookUrl(url)) {
    return {
      ok: false,
      status: 'unavailable',
      message: 'Discord webhook URL is invalid or unavailable.',
    };
  }

  const title = options.isTest
    ? 'GainzAlgo Mobile — test alert'
    : `GainzAlgo Mobile — ${options.signal.side.toUpperCase()} demo signal`;
  const body = {
    content: [
      `**${title}**`,
      `Symbol: BTC/USDT`,
      `Side: ${options.signal.side.toUpperCase()}`,
      `Timeframe: ${options.signal.timeframe}`,
      `Price: ${options.signal.signalPrice}`,
      `Candle: ${options.signal.candleTime}`,
      options.signal.strategyLabel,
      'Source: gainzalgo-mobile-demo',
    ].join('\n'),
  };

  const fetchFn = options.fetchImpl ?? fetch;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    const response = await fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (response.status === 429) {
      return {
        ok: false,
        status: 'rate_limited',
        message: 'Discord rate limit reached. Retry later.',
        httpStatus: 429,
      };
    }
    if (!response.ok) {
      return {
        ok: false,
        status: 'failed',
        message: `Discord delivery failed (${response.status}).`,
        httpStatus: response.status,
      };
    }
    return {
      ok: true,
      status: 'success',
      message: 'Discord delivery succeeded.',
      httpStatus: response.status,
    };
  } catch {
    return {
      ok: false,
      status: 'failed',
      message: 'Discord delivery network error.',
    };
  }
}
