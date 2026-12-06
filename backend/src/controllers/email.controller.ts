import type { Response } from 'express';

import type { AuthenticatedRequest } from '../middleware/authentication.js';
import {
  confirmEmailVerification,
  getEmailStatus,
  getVerificationPreview,
  removeEmailDestination,
  requestEmailVerification,
} from '../services/emailVerification.service.js';
import {
  sendAlertEmail,
  sendTestEmail,
} from '../services/emailAlert.service.js';
import { buildVerificationPage } from '../templates/verificationPage.js';

function clientIp(req: AuthenticatedRequest): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export async function requestVerification(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const installationId = req.installationId;
  if (!installationId) {
    res.status(401).json({ ok: false, message: 'Unauthorized' });
    return;
  }
  const result = await requestEmailVerification({
    installationId,
    email: String(req.body?.email ?? ''),
    clientIp: clientIp(req),
  });
  res.json({ ok: true, ...result });
}

export async function verifyPageGet(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const token = String(req.query.token ?? '');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (!token) {
    res
      .status(400)
      .type('html')
      .send(buildVerificationPage({ state: 'error', message: 'Missing token.' }));
    return;
  }
  const preview = await getVerificationPreview(token);
  if (preview.state === 'expired') {
    res.status(410).type('html').send(buildVerificationPage({ state: 'expired' }));
    return;
  }
  res.type('html').send(
    buildVerificationPage({
      state: 'confirm',
      token: preview.token,
      email: preview.email,
    }),
  );
}

export async function confirmVerification(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const token = String(
    (req.body && (req.body.token as string)) || req.query.token || '',
  );
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const result = await confirmEmailVerification(token);
  if (result.state === 'expired') {
    res.status(410).type('html').send(buildVerificationPage({ state: 'expired' }));
    return;
  }
  res.type('html').send(buildVerificationPage({ state: 'success' }));
}

export async function emailStatus(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const installationId = req.installationId;
  if (!installationId) {
    res.status(401).json({ ok: false, message: 'Unauthorized' });
    return;
  }
  const status = await getEmailStatus(installationId);
  res.json({ ok: true, ...status });
}

export async function sendTest(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const installationId = req.installationId;
  if (!installationId) {
    res.status(401).json({ ok: false, message: 'Unauthorized' });
    return;
  }
  const result = await sendTestEmail(installationId, clientIp(req));
  res.json({ ok: true, ...result });
}

export async function sendAlert(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const installationId = req.installationId;
  if (!installationId) {
    res.status(401).json({ ok: false, message: 'Unauthorized' });
    return;
  }
  const result = await sendAlertEmail(installationId, req.body, clientIp(req));
  res.json({ ok: true, ...result });
}

export async function deleteDestination(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const installationId = req.installationId;
  if (!installationId) {
    res.status(401).json({ ok: false, message: 'Unauthorized' });
    return;
  }
  await removeEmailDestination(installationId);
  res.json({ ok: true, removed: true });
}
