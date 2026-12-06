function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildVerificationPage(options: {
  state: 'confirm' | 'success' | 'expired' | 'error';
  token?: string;
  email?: string;
  message?: string;
}): string {
  const title =
    options.state === 'success'
      ? 'Email verified'
      : options.state === 'expired'
        ? 'Link expired'
        : options.state === 'error'
          ? 'Verification error'
          : 'Confirm your email address';

  const body =
    options.state === 'success'
      ? 'Email verified successfully. You can return to the GainzAlgo mobile application.'
      : options.state === 'expired'
        ? 'This confirmation link is invalid or has expired. Request a new link from the mobile app.'
        : options.state === 'error'
          ? escapeHtml(options.message ?? 'Unable to verify this email.')
          : `Confirm ownership of ${escapeHtml(options.email ?? 'your email address')} for GainzAlgo Mobile Assessment alerts.`;

  const form =
    options.state === 'confirm' && options.token
      ? `<form method="POST" action="/api/email/confirm">
          <input type="hidden" name="token" value="${escapeHtml(options.token)}" />
          <button type="submit" style="margin-top:18px;background:#54EF35;color:#0C0C0E;border:0;border-radius:6px;padding:12px 18px;font-weight:700;font-size:14px;cursor:pointer;">
            Confirm email
          </button>
        </form>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="referrer" content="no-referrer" />
  <meta http-equiv="Cache-Control" content="no-store" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { margin:0; background:#0C0C0E; color:#FFFFFF; font-family:Arial,sans-serif; }
    .wrap { min-height:100vh; display:flex; align-items:center; justify-content:center; padding:24px 12px; }
    .card { width:100%; max-width:440px; background:#0C0C0C; border:1px solid rgba(84,239,53,0.45); border-radius:12px; padding:22px; box-shadow:0 0 24px rgba(84,239,53,0.12); }
    .brand { font-size:13px; color:#54EF35; font-weight:700; margin-bottom:10px; }
    h1 { margin:0; font-size:20px; }
    p { margin:12px 0 0; color:#89909C; font-size:14px; line-height:1.5; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <div class="brand">GainzAlgo Mobile Assessment</div>
      <h1>${escapeHtml(title)}</h1>
      <p>${body}</p>
      ${form}
    </div>
  </div>
</body>
</html>`;
}
