import { loadEnv } from '../config/env.js';
import {
  finalizeDelivery,
  tryReserveDelivery,
} from '../repositories/delivery.repository.js';
import { getEmailDestination } from '../repositories/email.repository.js';
import { buildTradingAlertEmail } from '../templates/tradingAlertEmail.js';
import { buildTestEmail } from '../templates/testEmail.js';
import { canSendToVerifiedRecipient } from '../utils/rateLimitPolicy.js';
import {
  alertEventSchema,
  type AlertEventPayload,
} from '../utils/validation.js';
import { sendTransactionalEmail } from './brevo.service.js';
import { EmailServiceError } from './emailErrors.js';
import {
  enforceTestEmailQuotas,
  enforceTotalSendQuotas,
} from './emailQuota.service.js';

const MAX_EVENT_AGE_MS = 15 * 60_000;

export async function sendTestEmail(installationId: string, clientIp: string) {
  const env = loadEnv();
  const destination = await getEmailDestination(installationId);
  if (!destination?.verified || !destination.email_address) {
    throw new EmailServiceError(
      'Verify an email address before sending a test.',
      400,
      'email_unverified',
    );
  }
  if (
    !canSendToVerifiedRecipient({
      mode: env.recipientMode,
      allowlist: env.allowedRecipients,
      verifiedEmail: destination.email_address,
    })
  ) {
    throw new EmailServiceError(
      'Recipient is not permitted for delivery.',
      403,
      'recipient_not_allowed',
    );
  }

  await enforceTestEmailQuotas({
    installationId,
    email: destination.email_address,
    clientIp,
  });

  const eventId = `test-${installationId}-${Math.floor(Date.now() / 60_000)}`;
  const reserved = await tryReserveDelivery({
    installationId,
    eventId,
    kind: 'test',
    email: destination.email_address,
  });
  if (!reserved.reserved) {
    throw new EmailServiceError(
      'Test email already sent recently. Wait before retrying.',
      429,
      'duplicate_test',
    );
  }

  const template = buildTestEmail();
  const result = await sendTransactionalEmail({
    toEmail: destination.email_address,
    subject: template.subject,
    htmlContent: template.htmlContent,
    textContent: template.textContent,
  });

  await finalizeDelivery({
    installationId,
    eventId,
    kind: 'test',
    status: result.ok ? 'accepted' : 'rejected',
    providerMessageId: result.messageId,
    errorCode: result.errorCode,
  });

  if (!result.ok) {
    throw new EmailServiceError(
      result.errorMessage ?? 'Test email was not accepted.',
      result.status === 429 ? 429 : 502,
      result.errorCode ?? 'brevo_error',
    );
  }

  return {
    status: 'test_accepted' as const,
    providerAccepted: true,
    message:
      'Test email accepted by the provider. Inbox delivery is not guaranteed.',
  };
}

export async function sendAlertEmail(
  installationId: string,
  payload: unknown,
  clientIp: string,
) {
  const env = loadEnv();
  const parsed = alertEventSchema.safeParse(payload);
  if (!parsed.success) {
    throw new EmailServiceError('Invalid alert payload.', 400, 'invalid_payload');
  }
  const event = parsed.data;
  if (event.isReplay || event.isHistoricalBootstrap) {
    throw new EmailServiceError(
      'Replay and historical bootstrap events cannot be emailed.',
      400,
      'ineligible_event',
    );
  }

  const ageMs = Date.now() - event.generatedAt;
  if (ageMs > MAX_EVENT_AGE_MS || ageMs < -60_000) {
    throw new EmailServiceError(
      'Alert event is too old or has an invalid timestamp.',
      400,
      'stale_event',
    );
  }

  const destination = await getEmailDestination(installationId);
  if (!destination?.verified || !destination.email_address) {
    throw new EmailServiceError(
      'No verified email destination for this installation.',
      400,
      'email_unverified',
    );
  }
  if (
    !canSendToVerifiedRecipient({
      mode: env.recipientMode,
      allowlist: env.allowedRecipients,
      verifiedEmail: destination.email_address,
    })
  ) {
    throw new EmailServiceError(
      'Recipient is not permitted for delivery.',
      403,
      'recipient_not_allowed',
    );
  }

  await enforceTotalSendQuotas({
    installationId,
    email: destination.email_address,
    clientIp,
  });

  const reserved = await tryReserveDelivery({
    installationId,
    eventId: event.eventId,
    kind: 'alert',
    email: destination.email_address,
  });
  if (!reserved.reserved) {
    return {
      status: 'duplicate' as const,
      providerAccepted: false,
      message: 'Alert email already recorded for this event.',
    };
  }

  const template = buildTradingAlertEmail({
    side: event.side,
    symbolDisplay: 'BTC/USDT',
    timeframe: event.timeframe,
    signalPrice: event.signalPrice,
    candleTimeIso: new Date(event.candleTime * 1000).toISOString(),
    eventId: event.eventId,
  });

  const result = await sendTransactionalEmail({
    toEmail: destination.email_address,
    subject: template.subject,
    htmlContent: template.htmlContent,
    textContent: template.textContent,
  });

  await finalizeDelivery({
    installationId,
    eventId: event.eventId,
    kind: 'alert',
    status: result.ok ? 'accepted' : 'rejected',
    providerMessageId: result.messageId,
    errorCode: result.errorCode,
  });

  if (!result.ok) {
    throw new EmailServiceError(
      result.errorMessage ?? 'Alert email was not accepted.',
      result.status === 429 ? 429 : 502,
      result.errorCode ?? 'brevo_error',
    );
  }

  return {
    status: 'alert_accepted' as const,
    providerAccepted: true,
    message:
      'Alert email accepted by the provider. This is not proof of inbox delivery.',
  };
}

export type { AlertEventPayload };
