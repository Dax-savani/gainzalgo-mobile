import { Router } from 'express';

export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'gainzalgo-mobile-email-backend',
    time: new Date().toISOString(),
  });
});
