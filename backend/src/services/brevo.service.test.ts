import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { resetEnvCache } from '../config/env.js';
import { sendTransactionalEmail } from './brevo.service.js';

describe('brevo.service', () => {
  afterEach(() => {
    resetEnvCache();
    delete process.env.BREVO_API_KEY;
  });

  it('reports acceptance and rejection without exposing secrets', async () => {
    process.env.PORT = '3001';
    process.env.NODE_ENV = 'test';
    process.env.BREVO_API_KEY = 'xkeysib-test-key';
    process.env.BREVO_SENDER_EMAIL = 'sender@example.com';
    process.env.BREVO_SENDER_NAME = 'GainzAlgo Mobile Assessment';
    process.env.PUBLIC_BASE_URL = 'https://example.com';
    process.env.DATABASE_URL = 'postgresql://localhost/test';
    process.env.INSTALLATION_TOKEN_SECRET =
      '12345678901234567890123456789012';
    process.env.EMAIL_ALLOWED_RECIPIENTS = 'user@example.com';
    resetEnvCache();

    const ok = await sendTransactionalEmail(
      {
        toEmail: 'user@example.com',
        subject: 'Test',
        htmlContent: '<p>hi</p>',
        textContent: 'hi',
      },
      async () =>
        new Response(JSON.stringify({ messageId: 'msg-1' }), { status: 201 }),
    );
    assert.equal(ok.ok, true);
    assert.equal(ok.messageId, 'msg-1');

    const fail = await sendTransactionalEmail(
      {
        toEmail: 'user@example.com',
        subject: 'Test',
        htmlContent: '<p>hi</p>',
        textContent: 'hi',
      },
      async () =>
        new Response(
          JSON.stringify({
            code: 'unauthorized',
            message: 'invalid xkeysib-test-key',
          }),
          { status: 401 },
        ),
    );
    assert.equal(fail.ok, false);
    assert.match(fail.errorMessage ?? '', /redacted|invalid/i);
    assert.doesNotMatch(fail.errorMessage ?? '', /xkeysib-test-key/);
  });
});
