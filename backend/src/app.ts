import express from 'express';

import { errorHandler } from './middleware/errorHandler.js';
import { emailRouter } from './routes/email.routes.js';
import { healthRouter } from './routes/health.routes.js';
import { installationRouter } from './routes/installation.routes.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '32kb' }));
  app.use(express.urlencoded({ extended: false, limit: '32kb' }));

  app.use(healthRouter);
  app.use(installationRouter);
  app.use(emailRouter);
  app.use(errorHandler);

  return app;
}
