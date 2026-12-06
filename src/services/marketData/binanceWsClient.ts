import { BINANCE_INTERVAL_BY_TIMEFRAME } from '../../constants/market';
import type { MarketConnectionStatus, Timeframe } from '../../types/market';

import { BINANCE_WS_BASE_URL, DEMO_INSTRUMENT_SYMBOL } from './config';
import { createMarketDataError } from './errors';
import { parseBinanceKlineMessage } from './parseKlines';
import type {
  BinanceKlineStreamMessage,
  KlineSocketClient,
  KlineSocketHandlers,
} from './types';

function isKlineStreamMessage(value: unknown): value is BinanceKlineStreamMessage {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  if (record.e !== 'kline' || typeof record.s !== 'string') {
    return false;
  }
  const k = record.k;
  if (typeof k !== 'object' || k === null) {
    return false;
  }
  const candle = k as Record<string, unknown>;
  return (
    typeof candle.t === 'number' &&
    typeof candle.T === 'number' &&
    typeof candle.s === 'string' &&
    typeof candle.i === 'string' &&
    typeof candle.o === 'string' &&
    typeof candle.c === 'string' &&
    typeof candle.h === 'string' &&
    typeof candle.l === 'string' &&
    typeof candle.v === 'string' &&
    typeof candle.x === 'boolean'
  );
}

function buildKlineStreamUrl(timeframe: Timeframe): string {
  const interval = BINANCE_INTERVAL_BY_TIMEFRAME[timeframe];
  const stream = `${DEMO_INSTRUMENT_SYMBOL.toLowerCase()}@kline_${interval}`;
  return `${BINANCE_WS_BASE_URL}/ws/${stream}`;
}

/**
 * Create a live Binance kline socket client for BTCUSDT.
 * Live updates must not mutate replay chart state once Replay is implemented.
 */
export function createBinanceKlineSocket(
  timeframe: Timeframe,
  handlers: KlineSocketHandlers,
): KlineSocketClient {
  let socket: WebSocket | null = null;
  let status: MarketConnectionStatus = 'idle';
  let intentionalClose = false;
  const expectedInterval = BINANCE_INTERVAL_BY_TIMEFRAME[timeframe];

  const setStatus = (next: MarketConnectionStatus) => {
    status = next;
    handlers.onStatus?.(next);
  };

  const connect = () => {
    if (
      socket &&
      (socket.readyState === WebSocket.OPEN ||
        socket.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    intentionalClose = false;
    setStatus('connecting');

    try {
      socket = new WebSocket(buildKlineStreamUrl(timeframe));
    } catch (error) {
      setStatus('error');
      handlers.onError?.(
        createMarketDataError(
          'NETWORK',
          error instanceof Error
            ? error.message
            : 'Failed to open live market-data connection.',
          true,
        ),
      );
      return;
    }

    socket.onopen = () => {
      setStatus('connected');
    };

    socket.onmessage = (event) => {
      try {
        const payload: unknown = JSON.parse(String(event.data));
        if (!isKlineStreamMessage(payload)) {
          return;
        }
        if (payload.s !== DEMO_INSTRUMENT_SYMBOL) {
          return;
        }
        if (payload.k.s !== DEMO_INSTRUMENT_SYMBOL) {
          return;
        }
        if (payload.k.i !== expectedInterval) {
          // Reject obsolete subscription payloads.
          return;
        }
        handlers.onCandle(parseBinanceKlineMessage(payload));
      } catch (error) {
        handlers.onError?.(
          createMarketDataError(
            'PARSE',
            error instanceof Error
              ? error.message
              : 'Invalid live market-data message.',
            false,
          ),
        );
      }
    };

    socket.onerror = () => {
      setStatus('error');
      handlers.onError?.(
        createMarketDataError(
          'NETWORK',
          'Live market-data connection failed.',
          true,
        ),
      );
    };

    socket.onclose = () => {
      socket = null;
      if (intentionalClose) {
        setStatus('disconnected');
        return;
      }
      setStatus('disconnected');
    };
  };

  const disconnect = () => {
    intentionalClose = true;
    if (!socket) {
      setStatus('disconnected');
      return;
    }
    socket.close();
    socket = null;
    setStatus('disconnected');
  };

  return {
    connect,
    disconnect,
    getStatus: () => status,
    getTimeframe: () => timeframe,
  };
}
