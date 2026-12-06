import { loadEnv } from '../config/env.js';

export interface BrevoSendInput {
  toEmail: string;
  subject: string;
  htmlContent: string;
  textContent: string;
}

export interface BrevoSendResult {
  ok: boolean;
  accepted: boolean;
  messageId?: string;
  status: number;
  errorCode?: string;
  errorMessage?: string;
}

export async function sendTransactionalEmail(
  input: BrevoSendInput,
  fetchImpl: typeof fetch = fetch,
): Promise<BrevoSendResult> {
  const env = loadEnv();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.BREVO_TIMEOUT_MS);

  try {
    const response = await fetchImpl('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': env.BREVO_API_KEY,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        sender: {
          name: env.BREVO_SENDER_NAME,
          email: env.BREVO_SENDER_EMAIL,
        },
        to: [{ email: input.toEmail }],
        subject: input.subject,
        htmlContent: input.htmlContent,
        textContent: input.textContent,
      }),
      signal: controller.signal,
    });

    const rawText = await response.text();
    let payload: Record<string, unknown> = {};
    try {
      payload = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
    } catch {
      payload = {};
    }

    if (response.ok) {
      const messageId =
        typeof payload.messageId === 'string' ? payload.messageId : undefined;
      return {
        ok: true,
        accepted: true,
        messageId,
        status: response.status,
      };
    }

    const code =
      typeof payload.code === 'string'
        ? payload.code
        : `http_${response.status}`;
    const message =
      typeof payload.message === 'string'
        ? payload.message
        : 'Brevo rejected the email request.';

    return {
      ok: false,
      accepted: false,
      status: response.status,
      errorCode: code,
      errorMessage: sanitizeProviderMessage(message),
    };
  } catch (error) {
    const aborted =
      error instanceof Error &&
      (error.name === 'AbortError' || /aborted/i.test(error.message));
    return {
      ok: false,
      accepted: false,
      status: 0,
      errorCode: aborted ? 'timeout' : 'network_error',
      errorMessage: aborted
        ? 'Email provider request timed out.'
        : 'Email provider network error.',
    };
  } finally {
    clearTimeout(timer);
  }
}

function sanitizeProviderMessage(message: string): string {
  return message.replace(/xkeysib-[a-z0-9-]+/gi, '[redacted]').slice(0, 240);
}
