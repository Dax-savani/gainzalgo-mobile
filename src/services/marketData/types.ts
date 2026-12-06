import type { Candle, MarketConnectionStatus, Timeframe } from '../../types/market';

/**
 * Raw Binance kline array indexes:
 * 0 open time, 1 open, 2 high, 3 low, 4 close, 5 volume,
 * 6 close time, 7 quote volume, 8 trades, 9/10 taker buy volumes, 11 ignore
 */
export type BinanceKlineTuple = [
  number,
  string,
  string,
  string,
  string,
  string,
  number,
  string,
  number,
  string,
  string,
  string,
];

export interface FetchKlinesParams {
  symbol?: string;
  timeframe: Timeframe;
  limit?: number;
  /** Candle open time lower bound in Unix **seconds**. Converted to ms for Binance. */
  startTime?: number;
  /** Candle open time upper bound in Unix **seconds**. Converted to ms for Binance. */
  endTime?: number;
  signal?: AbortSignal;
}

export interface BinanceKlineStreamMessage {
  e: 'kline';
  E: number;
  s: string;
  k: {
    t: number;
    T: number;
    s: string;
    i: string;
    o: string;
    c: string;
    h: string;
    l: string;
    v: string;
    x: boolean;
  };
}

export interface KlineSocketHandlers {
  onCandle: (candle: Candle) => void;
  onStatus?: (status: MarketConnectionStatus) => void;
  onError?: (error: Error) => void;
}

export interface KlineSocketClient {
  connect: () => void;
  disconnect: () => void;
  getStatus: () => MarketConnectionStatus;
  getTimeframe: () => Timeframe;
}
