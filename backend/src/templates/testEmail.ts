export function buildTestEmail(): {
  subject: string;
  htmlContent: string;
  textContent: string;
} {
  const subject = 'GainzAlgo Mobile — Test Email';
  const textContent = [
    'GainzAlgo Mobile Assessment',
    '',
    'This is a TEST email. It is not a live BUY/SELL trading signal.',
    'If you received this, email delivery is configured for your installation.',
  ].join('\n');

  const htmlContent = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#0C0C0E;color:#FFFFFF;font-family:Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0C0C0E;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:520px;background:#0C0C0C;border:1px solid #292930;border-radius:10px;padding:20px;">
          <tr><td style="font-size:16px;font-weight:700;">GainzAlgo Mobile Assessment</td></tr>
          <tr><td style="padding-top:12px;">
            <span style="display:inline-block;background:#54EF35;color:#0C0C0E;font-weight:800;font-size:12px;padding:6px 10px;border-radius:4px;">TEST</span>
          </td></tr>
          <tr><td style="padding-top:14px;font-size:14px;color:#89909C;line-height:1.5;">
            This is a test message. It is not a live BUY or SELL trading signal.
          </td></tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, htmlContent, textContent };
}
