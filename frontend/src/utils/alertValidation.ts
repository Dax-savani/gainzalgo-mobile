import type { DestinationKind } from '../types/alerts';
import type { AlertSignalFilter } from '../types/signals';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PRIVATE_HOST_RE =
  /^(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|169\.254\.|\[::1\]|::1)/i;

export function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

export function isValidHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:') {
      return false;
    }
    if (url.username || url.password) {
      return false;
    }
    if (PRIVATE_HOST_RE.test(url.hostname)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function isValidDiscordWebhookUrl(value: string): boolean {
  if (!isValidHttpsUrl(value)) {
    return false;
  }
  try {
    const url = new URL(value.trim());
    const hostOk =
      url.hostname === 'discord.com' ||
      url.hostname === 'discordapp.com' ||
      url.hostname.endsWith('.discord.com') ||
      url.hostname.endsWith('.discordapp.com');
    return hostOk && url.pathname.includes('/api/webhooks/');
  } catch {
    return false;
  }
}

export function validateDestinationUrl(
  kind: DestinationKind,
  value: string,
): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'URL is required.';
  }
  if (kind === 'discord') {
    return isValidDiscordWebhookUrl(trimmed)
      ? null
      : 'Enter a valid Discord webhook HTTPS URL.';
  }
  return isValidHttpsUrl(trimmed)
    ? null
    : 'Enter a valid public HTTPS webhook URL (no localhost or credentials).';
}

export function maskDestinationUrl(url: string): string {
  try {
    const parsed = new URL(url.trim());
    const path = parsed.pathname;
    const tail = path.length > 8 ? path.slice(-6) : path;
    return `${parsed.hostname}…${tail}`;
  } catch {
    return 'configured destination';
  }
}

export function signalFilterLabel(side: AlertSignalFilter): string {
  switch (side) {
    case 'both':
      return 'Buy and Sell';
    case 'buy':
      return 'Buy';
    case 'sell':
      return 'Sell';
    default:
      return side;
  }
}
