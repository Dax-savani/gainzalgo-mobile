import type { EmailDestinationConfig } from '../types/alerts';

export interface RemoteEmailStatusInput {
  email: string | null;
  verified: boolean;
  verifiedAt?: string | null;
  awaitingVerification?: boolean;
  confirmationAvailable?: boolean;
}

function normalizeAddress(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

function toRemoteConfig(
  status: RemoteEmailStatusInput,
): EmailDestinationConfig | null {
  if (!status.email) {
    return null;
  }
  return {
    address: status.email,
    verified: status.verified,
    confirmationAvailable: status.confirmationAvailable !== false,
    awaitingVerification: Boolean(status.awaitingVerification),
    verifiedAt: status.verifiedAt ?? null,
  };
}

/**
 * Merges authoritative remote email verification into saved/draft config
 * without clobbering an in-progress user email draft.
 */
export function mergeRemoteEmailStatus(options: {
  draftEmail: EmailDestinationConfig | null;
  savedEmail: EmailDestinationConfig | null;
  status: RemoteEmailStatusInput;
  emailEditActive: boolean;
}): {
  draftEmail: EmailDestinationConfig | null;
  savedEmail: EmailDestinationConfig | null;
  emailEditActive: boolean;
} {
  const remoteEmail = toRemoteConfig(options.status);
  const draftAddress = normalizeAddress(options.draftEmail?.address);
  const remoteAddress = normalizeAddress(options.status.email);

  const savedEmail = remoteEmail;

  if (options.emailEditActive) {
    if (
      options.draftEmail &&
      draftAddress.length > 0 &&
      remoteAddress.length > 0 &&
      draftAddress === remoteAddress
    ) {
      return {
        draftEmail: remoteEmail,
        savedEmail,
        emailEditActive: !options.status.verified,
      };
    }

    if (options.draftEmail) {
      return {
        draftEmail: {
          ...options.draftEmail,
          verified: false,
          awaitingVerification:
            draftAddress.length > 0 && draftAddress === remoteAddress
              ? Boolean(options.status.awaitingVerification)
              : false,
          confirmationAvailable: options.status.confirmationAvailable !== false,
          verifiedAt: null,
        },
        savedEmail,
        emailEditActive: true,
      };
    }

    // User cleared the field (change-email) — keep draft empty while editing.
    return {
      draftEmail: null,
      savedEmail,
      emailEditActive: true,
    };
  }

  if (remoteEmail) {
    return {
      draftEmail: { ...remoteEmail },
      savedEmail,
      emailEditActive: false,
    };
  }

  if (options.draftEmail) {
    return {
      draftEmail: {
        ...options.draftEmail,
        verified: false,
        awaitingVerification: Boolean(options.status.awaitingVerification),
        confirmationAvailable: options.status.confirmationAvailable !== false,
      },
      savedEmail: null,
      emailEditActive: false,
    };
  }

  return {
    draftEmail: null,
    savedEmail: null,
    emailEditActive: false,
  };
}
