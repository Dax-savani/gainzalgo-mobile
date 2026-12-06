import type pg from 'pg';

import { getPool } from '../config/database.js';

export type DeliveryKind = 'alert' | 'test' | 'verification';
export type DeliveryStatus = 'accepted' | 'failed' | 'rejected';

export async function tryReserveDelivery(options: {
  installationId: string;
  eventId: string;
  kind: DeliveryKind;
  email: string;
  db?: pg.Pool | pg.PoolClient;
}): Promise<{ reserved: boolean }> {
  const db = options.db ?? getPool();
  try {
    await db.query(
      `INSERT INTO email_deliveries (installation_id, event_id, kind, email_address, status)
       VALUES ($1, $2, $3, $4, 'failed')`,
      [options.installationId, options.eventId, options.kind, options.email],
    );
    return { reserved: true };
  } catch (error) {
    const code =
      typeof error === 'object' && error && 'code' in error
        ? String((error as { code?: string }).code)
        : '';
    if (code === '23505') {
      return { reserved: false };
    }
    throw error;
  }
}

export async function finalizeDelivery(options: {
  installationId: string;
  eventId: string;
  kind: DeliveryKind;
  status: DeliveryStatus;
  providerMessageId?: string;
  errorCode?: string;
  db?: pg.Pool | pg.PoolClient;
}): Promise<void> {
  const db = options.db ?? getPool();
  await db.query(
    `UPDATE email_deliveries
     SET status = $4,
         provider_message_id = $5,
         error_code = $6
     WHERE installation_id = $1 AND event_id = $2 AND kind = $3`,
    [
      options.installationId,
      options.eventId,
      options.kind,
      options.status,
      options.providerMessageId ?? null,
      options.errorCode ?? null,
    ],
  );
}

/**
 * Atomically increments a persistent rate-limit counter for the given window.
 * `windowStart` may be a day (`YYYY-MM-DD`) or hour (`YYYY-MM-DDTHH`) id.
 * Concurrent callers serialize on the row conflict update.
 */
export async function incrementRateLimit(
  bucketKey: string,
  windowStart: string = new Date().toISOString().slice(0, 10),
  db: pg.Pool | pg.PoolClient = getPool(),
): Promise<number> {
  const result = await db.query<{ count: number }>(
    `INSERT INTO email_rate_limits (bucket_key, window_start, count, updated_at)
     VALUES ($1, $2, 1, NOW())
     ON CONFLICT (bucket_key) DO UPDATE
       SET count = CASE
             WHEN email_rate_limits.window_start = EXCLUDED.window_start
               THEN email_rate_limits.count + 1
             ELSE 1
           END,
           window_start = EXCLUDED.window_start,
           updated_at = NOW()
     RETURNING count`,
    [bucketKey, windowStart],
  );
  return result.rows[0]?.count ?? 1;
}
