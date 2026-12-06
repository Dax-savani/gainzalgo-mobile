import { MarketDataServiceError } from '../services/marketData/errors';

export function toUserFacingMarketError(error: unknown): string {
  if (error instanceof MarketDataServiceError) {
    switch (error.code) {
      case 'NETWORK':
        if (error.message.toLowerCase().includes('cancel')) {
          return 'Request cancelled.';
        }
        return 'No internet connection or market data unavailable.';
      case 'HTTP':
        return error.message;
      case 'PARSE':
        return 'Received invalid market data.';
      case 'UNSUPPORTED':
        return 'Unsupported market instrument.';
      default:
        return 'Market data is temporarily unavailable.';
    }
  }

  if (error instanceof Error && error.message) {
    return 'Market data is temporarily unavailable.';
  }

  return 'Market data is temporarily unavailable.';
}
