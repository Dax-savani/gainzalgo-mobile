import { isValidEmail } from './alertValidation';

export type EmailUiPhase =
  | 'service_unavailable'
  | 'not_configured'
  | 'awaiting_verification'
  | 'verified'
  | 'error';

export interface EmailStatusInput {
  configured: boolean;
  email: string | null;
  verified: boolean;
  verifiedAt: string | null;
  awaitingVerification: boolean;
  pendingExpiresAt: string | null;
  serviceAvailable: boolean;
}

export function resolveEmailDeliveryStatus(
  address: string | null | undefined,
  remote?: EmailStatusInput | null,
  apiConfigured = false,
): {
  configured: boolean;
  verified: boolean;
  confirmationAvailable: boolean;
  phase: EmailUiPhase;
  message: string;
} {
  if (!apiConfigured && !remote?.serviceAvailable) {
    return {
      configured: Boolean(address && isValidEmail(address)),
      verified: false,
      confirmationAvailable: false,
      phase: 'service_unavailable',
      message:
        'Email service unavailable. Set EXPO_PUBLIC_EMAIL_API_URL to the deployed backend.',
    };
  }

  if (remote?.verified && remote.email) {
    return {
      configured: true,
      verified: true,
      confirmationAvailable: true,
      phase: 'verified',
      message: `Verified: ${remote.email}`,
    };
  }

  if (remote?.awaitingVerification) {
    return {
      configured: true,
      verified: false,
      confirmationAvailable: true,
      phase: 'awaiting_verification',
      message:
        'Confirmation email accepted. Open your inbox and confirm ownership.',
    };
  }

  if (!address || !isValidEmail(address)) {
    return {
      configured: false,
      verified: false,
      confirmationAvailable: true,
      phase: 'not_configured',
      message: 'Enter an allowlisted email address, then send a confirmation link.',
    };
  }

  return {
    configured: true,
    verified: false,
    confirmationAvailable: true,
    phase: 'not_configured',
    message: 'Email saved locally as unverified until confirmation completes.',
  };
}
