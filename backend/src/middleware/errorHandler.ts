import type { NextFunction, Request, Response } from 'express';

import { EmailServiceError } from '../services/emailVerification.service.js';

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof EmailServiceError) {
    res.status(error.status).json({
      ok: false,
      code: error.code,
      message: error.message,
    });
    return;
  }

  console.error('[email-backend]', error instanceof Error ? error.message : 'unknown_error');
  res.status(500).json({
    ok: false,
    code: 'internal_error',
    message: 'Unexpected server error.',
  });
}
