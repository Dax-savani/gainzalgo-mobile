export function buildVerificationEmail(options: {
  confirmUrl: string;
  expiryMinutes: number;
}): { subject: string; htmlContent: string; textContent: string } {
  const subject = 'Confirm your GainzAlgo Mobile email address';
  const textContent = [
    'GainzAlgo Mobile Assessment',
    '',
    'Confirm your email address to receive trading alert emails.',
    `Open this link within ${options.expiryMinutes} minutes:`,
    options.confirmUrl,
    '',
    'If you did not request this, you can ignore this email.',
  ].join('\n');

  const htmlContent = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#0C0C0E;color:#FFFFFF;font-family:Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0C0C0E;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:520px;background:#0C0C0C;border:1px solid #292930;border-radius:10px;padding:24px;">
          <tr><td style="font-size:18px;font-weight:700;color:#FFFFFF;">GainzAlgo Mobile Assessment</td></tr>
          <tr><td style="padding-top:12px;font-size:14px;color:#89909C;line-height:1.5;">
            Confirm your email address to enable trading alert delivery for this installation.
          </td></tr>
          <tr><td style="padding-top:20px;" align="center">
            <a href="${options.confirmUrl}" style="display:inline-block;background:#54EF35;color:#0C0C0E;text-decoration:none;font-weight:700;font-size:14px;padding:12px 20px;border-radius:6px;">
              Verify email
            </a>
          </td></tr>
          <tr><td style="padding-top:16px;font-size:12px;color:#89909C;line-height:1.5;">
            This link expires in ${options.expiryMinutes} minutes. If you did not request confirmation, ignore this message.
          </td></tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, htmlContent, textContent };
}
