import { Router } from 'express';

import { createIpRateLimiter } from '../middleware/rateLimit.js';
import { registerInstallation } from '../services/installation.service.js';

export const installationRouter = Router();

installationRouter.post(
  '/api/installations',
  createIpRateLimiter({ windowMs: 60_000, max: 20 }),
  async (_req, res, next) => {
    try {
      const created = await registerInstallation();
      res.status(201).json({
        ok: true,
        installationId: created.installationId,
        token: created.token,
      });
    } catch (error) {
      next(error);
    }
  },
);
