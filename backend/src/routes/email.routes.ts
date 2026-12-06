import { Router } from 'express';

import {
  confirmVerification,
  deleteDestination,
  emailStatus,
  requestVerification,
  sendAlert,
  sendTest,
  verifyPageGet,
} from '../controllers/email.controller.js';
import { requireInstallationAuth } from '../middleware/authentication.js';
import { createIpRateLimiter } from '../middleware/rateLimit.js';

export const emailRouter = Router();

emailRouter.post(
  '/api/email/request-verification',
  requireInstallationAuth,
  createIpRateLimiter({ windowMs: 60_000, max: 10 }),
  async (req, res, next) => {
    try {
      await requestVerification(req, res);
    } catch (error) {
      next(error);
    }
  },
);

emailRouter.get('/api/email/verify', async (req, res, next) => {
  try {
    await verifyPageGet(req, res);
  } catch (error) {
    next(error);
  }
});

emailRouter.post('/api/email/confirm', async (req, res, next) => {
  try {
    await confirmVerification(req, res);
  } catch (error) {
    next(error);
  }
});

emailRouter.get(
  '/api/email/status',
  requireInstallationAuth,
  async (req, res, next) => {
    try {
      await emailStatus(req, res);
    } catch (error) {
      next(error);
    }
  },
);

emailRouter.post(
  '/api/email/send-test',
  requireInstallationAuth,
  createIpRateLimiter({ windowMs: 60_000, max: 5 }),
  async (req, res, next) => {
    try {
      await sendTest(req, res);
    } catch (error) {
      next(error);
    }
  },
);

emailRouter.post(
  '/api/email/alerts',
  requireInstallationAuth,
  createIpRateLimiter({ windowMs: 60_000, max: 30 }),
  async (req, res, next) => {
    try {
      await sendAlert(req, res);
    } catch (error) {
      next(error);
    }
  },
);

emailRouter.delete(
  '/api/email/destination',
  requireInstallationAuth,
  async (req, res, next) => {
    try {
      await deleteDestination(req, res);
    } catch (error) {
      next(error);
    }
  },
);
