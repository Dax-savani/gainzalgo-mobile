import { loadEnv } from '../config/env.js';
import {
  createInstallation,
  findInstallationByTokenHash,
  touchInstallation,
} from '../repositories/installation.repository.js';
import {
  generateInstallationToken,
  hashToken,
} from '../utils/tokens.js';

export async function registerInstallation(): Promise<{
  installationId: string;
  token: string;
}> {
  const env = loadEnv();
  const token = generateInstallationToken();
  const tokenHash = hashToken(token, env.INSTALLATION_TOKEN_SECRET);
  const created = await createInstallation(tokenHash);
  return { installationId: created.id, token };
}

export async function authenticateInstallation(
  bearerToken: string | undefined,
): Promise<{ installationId: string } | null> {
  if (!bearerToken) {
    return null;
  }
  const env = loadEnv();
  const tokenHash = hashToken(bearerToken, env.INSTALLATION_TOKEN_SECRET);
  const installation = await findInstallationByTokenHash(tokenHash);
  if (!installation) {
    return null;
  }
  await touchInstallation(installation.id);
  return { installationId: installation.id };
}
