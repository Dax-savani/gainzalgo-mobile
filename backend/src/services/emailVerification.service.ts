import { loadEnv } from '../config/env.js';
import {
  createVerification,
  findVerificationByTokenHash,
  getEmailDestination,
  invalidatePendingVerifications,
  latestPendingVerification,
  markEmailVerified,
  consumeVerificationAtomically,
  upsertUnverifiedEmail,
  clearEmailDestination,
} from '../repositories/email.repository.js';
import {
  finalizeDelivery,
  incrementRateLimit,
  tryReserveDelivery,
} from '../repositories/delivery.repository.js';
import { buildVerificationEmail } from '../templates/verificationEmail.js';
import { generateSecureToken, hashToken } from '../utils/tokens.js';
import { emailSchema, isEmailAllowed } from '../utils/validation.js';
import { sendTransactionalEmail } from './brevo.service.js';

export class EmailServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
  }
}

export async function requestEmailVerification(options: {
  installationId: string;
  email: string;
  clientIp: string;
}) {
  const env = loadEnv();
  const parsed = emailSchema.safeParse(options.email);
  if (!parsed.success) {
    throw new EmailServiceError('Enter a valid email address.', 400, 'invalid_email');
  }
  const email = parsed.data;

  if (!isEmailAllowed(email, env.allowedRecipients)) {
    throw new EmailServiceError(
      'This recipient is not on the assessment allowlist.',
      403,
      'recipient_not_allowed',
    );
  }

  const pending = await latestPendingVerification(options.installationId);
  if (pending && pending.expires_at.getTime() > Date.now()) {
    const elapsedMs = Date.now() - pending.created_at.getTime();
    const cooldownMs = env.EMAIL_RESEND_COOLDOWN_SECONDS * 1000;
    if (elapsedMs < cooldownMs) {
      const retryAfter = Math.ceil((cooldownMs - elapsedMs) / 1000);
      throw new EmailServiceError(
        `Please wait ${retryAfter}s before requesting another confirmation email.`,
        429,
        'resend_cooldown',
      );
    }
  }

  const installCount = await incrementRateLimit(
    `install:${options.installationId}`,
  );
  if (installCount > env.EMAIL_DAILY_LIMIT_PER_INSTALLATION) {
    throw new EmailServiceError(
      'Daily email limit reached for this installation.',
      429,
      'installation_limit',
    );
  }

  const globalCount = await incrementRateLimit('global');
  if (globalCount > env.EMAIL_GLOBAL_DAILY_LIMIT) {
    throw new EmailServiceError(
      'Global daily email limit reached.',
      429,
      'global_limit',
    );
  }

  const ipCount = await incrementRateLimit(`ip:${options.clientIp}`);
  if (ipCount > env.EMAIL_DAILY_LIMIT_PER_INSTALLATION) {
    throw new EmailServiceError(
      'Too many email requests from this network.',
      429,
      'ip_limit',
    );
  }

  await invalidatePendingVerifications(options.installationId);
  await upsertUnverifiedEmail(options.installationId, email);

  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken, env.INSTALLATION_TOKEN_SECRET);
  const expiresAt = new Date(
    Date.now() + env.EMAIL_VERIFICATION_EXPIRY_MINUTES * 60_000,
  );
  await createVerification({
    installationId: options.installationId,
    email,
    tokenHash,
    expiresAt,
  });

  const confirmUrl = `${env.PUBLIC_BASE_URL}/api/email/verify?token=${encodeURIComponent(rawToken)}`;
  const template = buildVerificationEmail({
    confirmUrl,
    expiryMinutes: env.EMAIL_VERIFICATION_EXPIRY_MINUTES,
  });

  const eventId = `verify-${options.installationId}-${Date.now()}`;
  const reserved = await tryReserveDelivery({
    installationId: options.installationId,
    eventId,
    kind: 'verification',
    email,
  });
  if (!reserved.reserved) {
    throw new EmailServiceError(
      'Duplicate verification request blocked.',
      409,
      'duplicate',
    );
  }

  const sendResult = await sendTransactionalEmail({
    toEmail: email,
    subject: template.subject,
    htmlContent: template.htmlContent,
    textContent: template.textContent,
  });

  await finalizeDelivery({
    installationId: options.installationId,
    eventId,
    kind: 'verification',
    status: sendResult.ok ? 'accepted' : 'rejected',
    providerMessageId: sendResult.messageId,
    errorCode: sendResult.errorCode,
  });

  if (!sendResult.ok) {
    throw new EmailServiceError(
      sendResult.errorMessage ?? 'Unable to send confirmation email.',
      sendResult.status === 429 ? 429 : 502,
      sendResult.errorCode ?? 'brevo_error',
    );
  }

  return {
    status: 'confirmation_accepted' as const,
    email,
    expiresAt: expiresAt.toISOString(),
    providerAccepted: true,
    message:
      'Confirmation email accepted by the provider. Check your inbox and confirm ownership.',
  };
}

export async function getVerificationPreview(rawToken: string) {
  const env = loadEnv();
  const tokenHash = hashToken(rawToken, env.INSTALLATION_TOKEN_SECRET);
  const row = await findVerificationByTokenHash(tokenHash);
  if (!row || row.consumed_at || row.expires_at.getTime() <= Date.now()) {
    return { state: 'expired' as const };
  }
  return {
    state: 'confirm' as const,
    email: row.email_address,
    token: rawToken,
  };
}

export async function confirmEmailVerification(rawToken: string) {
  const env = loadEnv();
  const tokenHash = hashToken(rawToken, env.INSTALLATION_TOKEN_SECRET);
  const consumed = await consumeVerificationAtomically(tokenHash);
  if (!consumed) {
    return { state: 'expired' as const };
  }
  await markEmailVerified(consumed.installation_id, consumed.email_address);
  return {
    state: 'success' as const,
    email: consumed.email_address,
  };
}

export async function getEmailStatus(installationId: string) {
  const destination = await getEmailDestination(installationId);
  const pending = await latestPendingVerification(installationId);
  const awaiting =
    Boolean(pending) &&
    !pending?.consumed_at &&
    (pending?.expires_at.getTime() ?? 0) > Date.now() &&
    !destination?.verified;

  return {
    configured: Boolean(destination?.email_address),
    email: destination?.email_address ?? null,
    verified: destination?.verified === true,
    verifiedAt: destination?.verified_at?.toISOString() ?? null,
    awaitingVerification: awaiting,
    pendingExpiresAt: awaiting ? pending?.expires_at.toISOString() ?? null : null,
    serviceAvailable: true,
  };
}

export async function removeEmailDestination(installationId: string) {
  await invalidatePendingVerifications(installationId);
  await clearEmailDestination(installationId);
}
