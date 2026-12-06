import { isValidEmail } from '../../utils/alertValidation';
import {
  resolveEmailDeliveryStatus,
  type EmailUiPhase,
} from '../../utils/emailStatus';
import {
  deliverAlertEmail,
  fetchEmailStatus,
  isEmailApiConfigured,
  requestEmailVerification,
  sendTestEmailRequest,
  type EmailRemoteStatus,
} from './emailApiClient';
import type { DemoSignal } from '../../types/signals';

export type { EmailUiPhase };

export function getEmailDeliveryStatus(
  address: string | null | undefined,
  remote?: EmailRemoteStatus | null,
): {
  configured: boolean;
  verified: boolean;
  confirmationAvailable: boolean;
  phase: EmailUiPhase;
  message: string;
} {
  return resolveEmailDeliveryStatus(
    address,
    remote ?? null,
    isEmailApiConfigured(),
  );
}

export async function refreshEmailStatus(): Promise<{
  ok: boolean;
  status: EmailRemoteStatus | null;
  message: string;
}> {
  return fetchEmailStatus();
}

export async function sendConfirmationEmail(address: string): Promise<{
  ok: boolean;
  message: string;
}> {
  if (!isValidEmail(address)) {
    return { ok: false, message: 'Enter a valid email address.' };
  }
  return requestEmailVerification(address.trim());
}

export async function sendTestAlertEmail(): Promise<{
  ok: boolean;
  message: string;
}> {
  return sendTestEmailRequest();
}

export async function sendAlertEmail(options: {
  signal: DemoSignal;
  eventId: string;
}): Promise<{ ok: boolean; message: string }> {
  if (!isEmailApiConfigured()) {
    return {
      ok: false,
      message: 'Email service unavailable.',
    };
  }
  const result = await deliverAlertEmail({
    eventId: options.eventId,
    symbol: 'BTCUSDT',
    timeframe: options.signal.timeframe as
      | '1m'
      | '15m'
      | '1h'
      | '4h'
      | '1d'
      | '1w',
    strategyId: 'demo-ema-9-21',
    side: options.signal.side,
    candleTime: options.signal.candleTime,
    signalPrice: options.signal.signalPrice,
    generatedAt: options.signal.generatedAt,
    isDemoStrategy: true,
    isReplay: false,
    isHistoricalBootstrap: false,
  });
  return { ok: result.ok, message: result.message };
}
