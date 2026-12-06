export type EmailRecipientMode = 'allowlist' | 'public';

export function dayWindowId(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function hourWindowId(now: Date = new Date()): string {
  return now.toISOString().slice(0, 13);
}

export function isLimitExceeded(count: number, max: number): boolean {
  return count > max;
}

export function isRecipientPermitted(options: {
  email: string;
  mode: EmailRecipientMode;
  allowlist: Set<string>;
}): boolean {
  const normalized = options.email.trim().toLowerCase();
  if (!normalized) {
    return false;
  }
  if (options.mode === 'public') {
    return true;
  }
  if (options.allowlist.size === 0) {
    return false;
  }
  return options.allowlist.has(normalized);
}

/** Alerts/tests may only target the verified installation recipient. */
export function canSendToVerifiedRecipient(options: {
  mode: EmailRecipientMode;
  allowlist: Set<string>;
  verifiedEmail: string | null | undefined;
}): boolean {
  const email = options.verifiedEmail?.trim().toLowerCase() ?? '';
  if (!email) {
    return false;
  }
  return isRecipientPermitted({
    email,
    mode: options.mode,
    allowlist: options.allowlist,
  });
}
