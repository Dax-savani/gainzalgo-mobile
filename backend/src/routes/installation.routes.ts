import { Router } from 'express';

import { loadEnv } from '../config/env.js';
import { createIpRateLimiter } from '../middleware/rateLimit.js';
import { EmailServiceError } from '../services/emailErrors.js';
import { enforceInstallationCreateQuota } from '../services/emailQuota.service.js';
import { registerInstallation } from '../services/installation.service.js';

export const installationRouter = Router();

let burstLimiter: ReturnType<typeof createIpRateLimiter> | null = null;

function getInstallationBurstLimiter() {
  if (!burstLimiter) {
    const env = loadEnv();
    burstLimiter = createIpRateLimiter({
      windowMs: 60_000,
      max: env.INSTALLATION_CREATE_PER_IP_PER_MINUTE,
    });
  }
  return burstLimiter;
}

installationRouter.post(
  '/api/installations',
  (req, res, next) => getInstallationBurstLimiter()(req, res, next),
  async (req, res, next) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      await enforceInstallationCreateQuota(clientIp);
      const created = await registerInstallation();
      res.status(201).json({
        ok: true,
        installationId: created.installationId,
        token: created.token,
      });
    } catch (error) {
      if (error instanceof EmailServiceError) {
        res.status(error.status).json({
          ok: false,
          code: error.code,
          message: error.message,
        });
        return;
      }
      next(error);
    }
  },
);
