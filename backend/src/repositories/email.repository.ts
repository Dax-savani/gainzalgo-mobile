import type pg from 'pg';

import { getPool } from '../config/database.js';

export interface EmailDestinationRow {
  installation_id: string;
  email_address: string;
  verified: boolean;
  verified_at: Date | null;
  updated_at: Date;
}

export interface EmailVerificationRow {
  id: string;
  installation_id: string;
  email_address: string;
  token_hash: string;
  expires_at: Date;
  consumed_at: Date | null;
  created_at: Date;
}

export async function getEmailDestination(
  installationId: string,
  db: pg.Pool | pg.PoolClient = getPool(),
): Promise<EmailDestinationRow | null> {
  const result = await db.query<EmailDestinationRow>(
    `SELECT * FROM email_destinations WHERE installation_id = $1`,
    [installationId],
  );
  return result.rows[0] ?? null;
}

export async function upsertUnverifiedEmail(
  installationId: string,
  email: string,
  db: pg.Pool | pg.PoolClient = getPool(),
): Promise<void> {
  await db.query(
    `INSERT INTO email_destinations (installation_id, email_address, verified, verified_at, updated_at)
     VALUES ($1, $2, FALSE, NULL, NOW())
     ON CONFLICT (installation_id) DO UPDATE
       SET email_address = EXCLUDED.email_address,
           verified = FALSE,
           verified_at = NULL,
           updated_at = NOW()`,
    [installationId, email],
  );
}

export async function markEmailVerified(
  installationId: string,
  email: string,
  db: pg.Pool | pg.PoolClient = getPool(),
): Promise<void> {
  await db.query(
    `INSERT INTO email_destinations (installation_id, email_address, verified, verified_at, updated_at)
     VALUES ($1, $2, TRUE, NOW(), NOW())
     ON CONFLICT (installation_id) DO UPDATE
       SET email_address = EXCLUDED.email_address,
           verified = TRUE,
           verified_at = NOW(),
           updated_at = NOW()`,
    [installationId, email],
  );
}

export async function clearEmailDestination(
  installationId: string,
  db: pg.Pool | pg.PoolClient = getPool(),
): Promise<void> {
  await db.query(`DELETE FROM email_destinations WHERE installation_id = $1`, [
    installationId,
  ]);
}

export async function invalidatePendingVerifications(
  installationId: string,
  db: pg.Pool | pg.PoolClient = getPool(),
): Promise<void> {
  await db.query(
    `UPDATE email_verifications
     SET consumed_at = NOW()
     WHERE installation_id = $1 AND consumed_at IS NULL`,
    [installationId],
  );
}

export async function createVerification(options: {
  installationId: string;
  email: string;
  tokenHash: string;
  expiresAt: Date;
  db?: pg.Pool | pg.PoolClient;
}): Promise<EmailVerificationRow> {
  const db = options.db ?? getPool();
  const result = await db.query<EmailVerificationRow>(
    `INSERT INTO email_verifications (installation_id, email_address, token_hash, expires_at)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [
      options.installationId,
      options.email,
      options.tokenHash,
      options.expiresAt.toISOString(),
    ],
  );
  return result.rows[0];
}

export async function findVerificationByTokenHash(
  tokenHash: string,
  db: pg.Pool | pg.PoolClient = getPool(),
): Promise<EmailVerificationRow | null> {
  const result = await db.query<EmailVerificationRow>(
    `SELECT * FROM email_verifications WHERE token_hash = $1 LIMIT 1`,
    [tokenHash],
  );
  return result.rows[0] ?? null;
}

export async function consumeVerificationAtomically(
  tokenHash: string,
  db: pg.Pool | pg.PoolClient = getPool(),
): Promise<EmailVerificationRow | null> {
  const result = await db.query<EmailVerificationRow>(
    `UPDATE email_verifications
     SET consumed_at = NOW()
     WHERE token_hash = $1
       AND consumed_at IS NULL
       AND expires_at > NOW()
     RETURNING *`,
    [tokenHash],
  );
  return result.rows[0] ?? null;
}

export async function latestPendingVerification(
  installationId: string,
  db: pg.Pool | pg.PoolClient = getPool(),
): Promise<EmailVerificationRow | null> {
  const result = await db.query<EmailVerificationRow>(
    `SELECT * FROM email_verifications
     WHERE installation_id = $1 AND consumed_at IS NULL
     ORDER BY created_at DESC
     LIMIT 1`,
    [installationId],
  );
  return result.rows[0] ?? null;
}
