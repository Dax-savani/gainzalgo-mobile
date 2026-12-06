import { loadEnv } from '../config/env.js';
import { incrementRateLimit } from '../repositories/delivery.repository.js';
import {
  dayWindowId,
  hourWindowId,
  isLimitExceeded,
} from '../utils/rateLimitPolicy.js';
import { EmailServiceError } from './emailErrors.js';

async function assertBucket(options: {
  key: string;
  window: string;
  max: number;
  code: string;
  message: string;
}): Promise<void> {
  const count = await incrementRateLimit(options.key, options.window);
  if (isLimitExceeded(count, options.max)) {
    throw new EmailServiceError(options.message, 429, options.code);
  }
}

/** Verification-only quotas (hourly + reserved daily verification budget). */
export async function enforceVerificationQuotas(options: {
  installationId: string;
  email: string;
  clientIp: string;
}): Promise<void> {
  const env = loadEnv();
  const hour = hourWindowId();
  const day = dayWindowId();

  await assertBucket({
    key: `verify:recipient:${options.email}`,
    window: hour,
    max: env.EMAIL_VERIFY_HOURLY_PER_RECIPIENT,
    code: 'recipient_verify_limit',
    message: 'Too many confirmation emails for this address. Try again later.',
  });

  await assertBucket({
    key: `verify:install:${options.installationId}`,
    window: hour,
    max: env.EMAIL_VERIFY_HOURLY_PER_INSTALLATION,
    code: 'installation_verify_limit',
    message: 'Too many confirmation requests for this installation.',
  });

  await assertBucket({
    key: `verify:ip:${options.clientIp}`,
    window: hour,
    max: env.EMAIL_VERIFY_HOURLY_PER_IP,
    code: 'ip_verify_limit',
    message: 'Too many confirmation requests from this network.',
  });

  await assertBucket({
    key: 'verify:global',
    window: day,
    max: env.EMAIL_VERIFY_GLOBAL_DAILY_LIMIT,
    code: 'verify_global_limit',
    message: 'Daily confirmation email quota reached. Try again tomorrow.',
  });

  // Verification also consumes total outbound quota.
  await enforceTotalSendQuotas({
    installationId: options.installationId,
    email: options.email,
    clientIp: options.clientIp,
  });
}

/** Shared outbound quotas for verification, test, and alert emails. */
export async function enforceTotalSendQuotas(options: {
  installationId: string;
  email: string;
  clientIp: string;
}): Promise<void> {
  const env = loadEnv();
  const day = dayWindowId();

  await assertBucket({
    key: `send:install:${options.installationId}`,
    window: day,
    max: env.EMAIL_DAILY_LIMIT_PER_INSTALLATION,
    code: 'installation_limit',
    message: 'Daily email limit reached for this installation.',
  });

  await assertBucket({
    key: `send:recipient:${options.email}`,
    window: day,
    max: env.EMAIL_DAILY_LIMIT_PER_RECIPIENT,
    code: 'recipient_limit',
    message: 'Daily email limit reached for this recipient.',
  });

  await assertBucket({
    key: `send:ip:${options.clientIp}`,
    window: day,
    max: env.EMAIL_DAILY_LIMIT_PER_INSTALLATION,
    code: 'ip_limit',
    message: 'Too many email requests from this network.',
  });

  await assertBucket({
    key: 'send:global',
    window: day,
    max: env.EMAIL_GLOBAL_DAILY_LIMIT,
    code: 'global_limit',
    message: 'Global daily email limit reached.',
  });
}

export async function enforceTestEmailQuotas(options: {
  installationId: string;
  email: string;
  clientIp: string;
}): Promise<void> {
  const env = loadEnv();
  const day = dayWindowId();

  await assertBucket({
    key: `test:install:${options.installationId}`,
    window: day,
    max: env.EMAIL_TEST_DAILY_PER_INSTALLATION,
    code: 'test_limit',
    message: 'Daily test email limit reached for this installation.',
  });

  await enforceTotalSendQuotas(options);
}

export async function enforceInstallationCreateQuota(
  clientIp: string,
): Promise<void> {
  const env = loadEnv();
  const day = dayWindowId();
  await assertBucket({
    key: `installations:ip:${clientIp}`,
    window: day,
    max: env.INSTALLATION_CREATE_DAILY_PER_IP,
    code: 'installation_create_limit',
    message: 'Too many installation registrations from this network.',
  });
}
