import type { Timeframe } from './market';

export type SignalSide = 'buy' | 'sell';

export type AlertSignalFilter = 'both' | 'buy' | 'sell';

export const DEMO_STRATEGY_ID = 'demo-ema-9-21' as const;

/** Compact UI label shown in toolbars and alert fields. */
export const DEMO_STRATEGY_LABEL = 'EMA 9/21' as const;

/** Accessible disclosure — not proprietary V2 Alpha. */
export const DEMO_STRATEGY_DISCLOSURE =
  'EMA 9/21 crossover — not GainzAlgo V2 Alpha' as const;

export interface DemoSignal {
  side: SignalSide;
  symbol: string;
  timeframe: Timeframe;
  strategyId: typeof DEMO_STRATEGY_ID;
  strategyLabel: typeof DEMO_STRATEGY_LABEL;
  /** Completed candle open time (Unix seconds). */
  candleTime: number;
  signalPrice: number;
  generatedAt: number;
  isDemoStrategy: true;
}

export interface ChartSignalMarker {
  time: number;
  side: SignalSide;
  text: string;
  /** Optional price for callout anchoring (defaults to candle close). */
  price?: number;
}
