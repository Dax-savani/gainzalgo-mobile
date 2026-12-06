import { z } from 'zod';

import type { EmailRecipientMode } from '../utils/rateLimitPolicy.js';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3001),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  BREVO_API_KEY: z.string().min(1, 'BREVO_API_KEY is required'),
  BREVO_SENDER_EMAIL: z.string().email('BREVO_SENDER_EMAIL must be a valid email'),
  BREVO_SENDER_NAME: z.string().min(1).default('GainzAlgo Mobile Assessment'),
  PUBLIC_BASE_URL: z.string().url('PUBLIC_BASE_URL must be a valid URL'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  INSTALLATION_TOKEN_SECRET: z
    .string()
    .min(32, 'INSTALLATION_TOKEN_SECRET must be at least 32 characters'),
  EMAIL_RECIPIENT_MODE: z.enum(['allowlist', 'public']).default('allowlist'),
  EMAIL_VERIFICATION_EXPIRY_MINUTES: z.coerce.number().int().positive().default(30),
  EMAIL_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().nonnegative().default(60),
  EMAIL_VERIFY_HOURLY_PER_RECIPIENT: z.coerce.number().int().positive().default(3),
  EMAIL_VERIFY_HOURLY_PER_INSTALLATION: z.coerce.number().int().positive().default(5),
  EMAIL_VERIFY_HOURLY_PER_IP: z.coerce.number().int().positive().default(10),
  EMAIL_VERIFY_GLOBAL_DAILY_LIMIT: z.coerce.number().int().positive().default(30),
  EMAIL_TEST_DAILY_PER_INSTALLATION: z.coerce.number().int().positive().default(3),
  EMAIL_DAILY_LIMIT_PER_INSTALLATION: z.coerce.number().int().positive().default(10),
  EMAIL_DAILY_LIMIT_PER_RECIPIENT: z.coerce.number().int().positive().default(10),
  EMAIL_GLOBAL_DAILY_LIMIT: z.coerce.number().int().positive().default(100),
  INSTALLATION_CREATE_PER_IP_PER_MINUTE: z.coerce.number().int().positive().default(5),
  INSTALLATION_CREATE_DAILY_PER_IP: z.coerce.number().int().positive().default(20),
  EMAIL_ALLOWED_RECIPIENTS: z.string().default(''),
  BREVO_TIMEOUT_MS: z.coerce.number().int().positive().default(15_000),
});

export type AppEnv = z.infer<typeof envSchema> & {
  allowedRecipients: Set<string>;
  recipientMode: EmailRecipientMode;
};

let cached: AppEnv | null = null;

function parseAllowlist(raw: string): Set<string> {
  return new Set(
    raw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  if (cached && source === process.env) {
    return cached;
  }
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid backend configuration: ${details}`);
  }
  const env: AppEnv = {
    ...parsed.data,
    PUBLIC_BASE_URL: parsed.data.PUBLIC_BASE_URL.replace(/\/$/, ''),
    allowedRecipients: parseAllowlist(parsed.data.EMAIL_ALLOWED_RECIPIENTS),
    recipientMode: parsed.data.EMAIL_RECIPIENT_MODE,
  };
  if (source === process.env) {
    cached = env;
  }
  return env;
}

export function resetEnvCache(): void {
  cached = null;
}
