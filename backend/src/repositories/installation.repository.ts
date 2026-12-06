import type pg from 'pg';

import { getPool } from '../config/database.js';

export async function createInstallation(
  tokenHash: string,
  db: pg.Pool | pg.PoolClient = getPool(),
): Promise<{ id: string }> {
  const result = await db.query<{ id: string }>(
    `INSERT INTO installations (token_hash)
     VALUES ($1)
     RETURNING id`,
    [tokenHash],
  );
  return result.rows[0];
}

export async function findInstallationByTokenHash(
  tokenHash: string,
  db: pg.Pool | pg.PoolClient = getPool(),
): Promise<{ id: string } | null> {
  const result = await db.query<{ id: string }>(
    `SELECT id FROM installations WHERE token_hash = $1 LIMIT 1`,
    [tokenHash],
  );
  return result.rows[0] ?? null;
}

export async function touchInstallation(
  installationId: string,
  db: pg.Pool | pg.PoolClient = getPool(),
): Promise<void> {
  await db.query(
    `UPDATE installations SET last_seen_at = NOW() WHERE id = $1`,
    [installationId],
  );
}
