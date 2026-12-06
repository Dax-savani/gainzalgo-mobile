export function buildTradingAlertEmail(options: {
  side: 'buy' | 'sell';
  symbolDisplay: string;
  timeframe: string;
  signalPrice: number;
  candleTimeIso: string;
  eventId: string;
}): { subject: string; htmlContent: string; textContent: string } {
  const isBuy = options.side === 'buy';
  const subject = `${options.symbolDisplay} — ${isBuy ? 'BUY' : 'SELL'} Signal`;
  const calloutBg = isBuy ? '#19FF00' : '#FF0000';
  const calloutFg = isBuy ? '#000000' : '#FFFFFF';
  const sideLabel = isBuy ? 'BUY' : 'SELL';

  const textContent = [
    'GainzAlgo Mobile Assessment',
    `${sideLabel} signal for ${options.symbolDisplay}`,
    `Timeframe: ${options.timeframe}`,
    `Price: ${options.signalPrice}`,
    `Candle: ${options.candleTimeIso}`,
    'Strategy: EMA 9/21 (not GainzAlgo V2 Alpha)',
    `Event: ${options.eventId}`,
    '',
    'Disable email alerts in the mobile app Destinations tab.',
  ].join('\n');

  const htmlContent = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#0C0C0E;color:#FFFFFF;font-family:Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0C0C0E;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:520px;background:#0C0C0C;border:1px solid #292930;border-radius:10px;padding:20px;">
          <tr><td style="font-size:16px;font-weight:700;">GainzAlgo Mobile Assessment</td></tr>
          <tr><td style="padding-top:14px;" align="center">
            <span style="display:inline-block;background:${calloutBg};color:${calloutFg};font-weight:800;font-size:14px;padding:8px 16px;border-radius:6px;">
              ${sideLabel}
            </span>
          </td></tr>
          <tr><td style="padding-top:16px;font-size:14px;color:#FFFFFF;line-height:1.6;">
            <strong>${options.symbolDisplay}</strong><br/>
            Timeframe: ${options.timeframe}<br/>
            Price: ${options.signalPrice}<br/>
            Candle: ${options.candleTimeIso}<br/>
            Strategy: EMA 9/21
          </td></tr>
          <tr><td style="padding-top:12px;font-size:11px;color:#89909C;line-height:1.5;">
            EMA 9/21 crossover differs from proprietary GainzAlgo V2 Alpha.
            Event ${options.eventId}. Disable future emails in the mobile app Destinations tab.
          </td></tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, htmlContent, textContent };
}
