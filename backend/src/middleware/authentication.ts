import type { NextFunction, Request, Response } from 'express';

import { authenticateInstallation } from '../services/installation.service.js';

export interface AuthenticatedRequest extends Request {
  installationId?: string;
}

export async function requireInstallationAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const header = req.header('authorization') ?? '';
    const match = /^Bearer\s+(.+)$/i.exec(header);
    const auth = await authenticateInstallation(match?.[1]);
    if (!auth) {
      res.status(401).json({
        ok: false,
        code: 'unauthorized',
        message: 'Installation authentication required.',
      });
      return;
    }
    req.installationId = auth.installationId;
    next();
  } catch (error) {
    next(error);
  }
}
