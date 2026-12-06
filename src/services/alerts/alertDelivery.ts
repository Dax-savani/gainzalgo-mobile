import type { AlertRule, DeliveryStatus } from '../../types/alerts';
import type { DemoSignal } from '../../types/signals';
import { readDestinationSecret } from './alertPersistence';
import { sendDiscordAlert } from './discordDelivery';
import { sendAlertEmail } from './emailDelivery';
import { sendGenericWebhook } from './webhookDelivery';

export interface DestinationRef {
  id: string;
  kind: 'discord' | 'webhook';
}

export async function deliverAlertEvent(options: {
  signal: DemoSignal;
  rule: AlertRule;
  eventId: string;
  destinations: DestinationRef[];
  emailAddress: string | null;
  emailVerified?: boolean;
  isTest?: boolean;
}): Promise<{
  email: DeliveryStatus;
  discord: DeliveryStatus;
  webhook: DeliveryStatus;
}> {
  const result = {
    email: 'unavailable' as DeliveryStatus,
    discord: 'unavailable' as DeliveryStatus,
    webhook: 'unavailable' as DeliveryStatus,
  };

  if (options.rule.channels.email) {
    if (!options.emailAddress || options.emailVerified !== true) {
      result.email = 'unavailable';
    } else {
      const emailResult = await sendAlertEmail({
        signal: options.signal,
        eventId: options.eventId,
      });
      result.email = emailResult.ok ? 'success' : 'failed';
    }
  } else {
    result.email = 'skipped';
  }

  const discordDest = options.destinations.find((item) => item.kind === 'discord');
  if (options.rule.channels.discord) {
    if (!discordDest) {
      result.discord = 'unavailable';
    } else {
      const secret = await readDestinationSecret(discordDest.id);
      if (!secret) {
        result.discord = 'unavailable';
      } else {
        const delivery = await sendDiscordAlert({
          webhookUrl: secret,
          signal: options.signal,
          isTest: options.isTest,
        });
        result.discord =
          delivery.status === 'rate_limited' ? 'failed' : delivery.status;
      }
    }
  } else {
    result.discord = 'skipped';
  }

  const webhookDest = options.destinations.find((item) => item.kind === 'webhook');
  if (options.rule.channels.webhook) {
    if (!webhookDest) {
      result.webhook = 'unavailable';
    } else {
      const secret = await readDestinationSecret(webhookDest.id);
      if (!secret) {
        result.webhook = 'unavailable';
      } else {
        const delivery = await sendGenericWebhook({
          webhookUrl: secret,
          signal: options.signal,
          eventId: options.eventId,
          isTest: options.isTest,
        });
        result.webhook =
          delivery.status === 'rate_limited' ? 'failed' : delivery.status;
      }
    }
  } else {
    result.webhook = 'skipped';
  }

  return result;
}
