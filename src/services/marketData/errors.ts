import type { MarketDataError } from '../../types/market';

export class MarketDataServiceError extends Error {
  readonly code: MarketDataError['code'];
  readonly retryable: boolean;

  constructor(error: MarketDataError) {
    super(error.message);
    this.name = 'MarketDataServiceError';
    this.code = error.code;
    this.retryable = error.retryable;
  }

  toJSON(): MarketDataError {
    return {
      code: this.code,
      message: this.message,
      retryable: this.retryable,
    };
  }
}

export function createMarketDataError(
  code: MarketDataError['code'],
  message: string,
  retryable: boolean,
): MarketDataServiceError {
  return new MarketDataServiceError({ code, message, retryable });
}
