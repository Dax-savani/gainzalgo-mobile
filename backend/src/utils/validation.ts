import { z } from 'zod';

import {
  isRecipientPermitted,
  type EmailRecipientMode,
} from './rateLimitPolicy.js';

export const emailSchema = z
  .string()
  .trim()
  .email()
  .transform((value) => value.toLowerCase());

export const alertEventSchema = z.object({
  eventId: z.string().min(8).max(200),
  symbol: z.literal('BTCUSDT'),
  timeframe: z.enum(['1m', '15m', '1h', '4h', '1d', '1w']),
  strategyId: z.literal('demo-ema-9-21'),
  side: z.enum(['buy', 'sell']),
  candleTime: z.number().int().positive(),
  signalPrice: z.number().positive(),
  generatedAt: z.number().int().positive(),
  isDemoStrategy: z.literal(true),
  isReplay: z.literal(false).optional().default(false),
  isHistoricalBootstrap: z.literal(false).optional().default(false),
});

export type AlertEventPayload = z.infer<typeof alertEventSchema>;

/**
 * Allowlist-only check (legacy). Prefer isRecipientPermitted with mode.
 * Empty allowlist rejects all addresses.
 */
export function isEmailAllowed(
  email: string,
  allowlist: Set<string>,
): boolean {
  return isRecipientPermitted({
    email,
    mode: 'allowlist',
    allowlist,
  });
}

export function assertRecipientModeAccess(options: {
  email: string;
  mode: EmailRecipientMode;
  allowlist: Set<string>;
}): boolean {
  return isRecipientPermitted(options);
}

export type { EmailRecipientMode };
