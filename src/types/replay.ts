import type { Candle, Timeframe } from './market';

export type ReplayStatus =
  | 'inactive'
  | 'selecting'
  | 'loading'
  | 'paused'
  | 'playing'
  | 'completed'
  | 'error';

export const REPLAY_SPEEDS = [
  0.1, 0.2, 0.3, 0.5, 1, 2, 3, 5, 7, 10,
] as const;

export type ReplaySpeed = (typeof REPLAY_SPEEDS)[number];

export const DEFAULT_REPLAY_SPEED: ReplaySpeed = 1;

/**
 * Base cadence for candle-mode playback at 1x.
 * Delay between steps = BASE_CANDLE_CADENCE_MS / speed.
 */
export const BASE_CANDLE_CADENCE_MS = 350;

export const REPLAY_INTERVAL_IDS = [
  '150ms',
  '350ms',
  '650ms',
  '1tick',
  '1m',
  '2m',
  '3m',
  '5m',
  '10m',
  '15m',
  '30m',
  '45m',
  '1h',
  '2h',
  '3h',
  '4h',
  '1D',
  '1W',
] as const;

export type ReplayIntervalId = (typeof REPLAY_INTERVAL_IDS)[number];

export type ReplayIntervalKind = 'subsecond' | 'tick' | 'ohlc-step';

export interface ReplayIntervalDefinition {
  id: ReplayIntervalId;
  label: string;
  kind: ReplayIntervalKind;
  /** Wall-clock / aggregation size in seconds for OHLC-step intervals. */
  seconds?: number;
}

export const REPLAY_INTERVALS: ReplayIntervalDefinition[] = [
  { id: '150ms', label: '150ms', kind: 'subsecond' },
  { id: '350ms', label: '350ms', kind: 'subsecond' },
  { id: '650ms', label: '650ms', kind: 'subsecond' },
  { id: '1tick', label: '1 tick', kind: 'tick' },
  { id: '1m', label: '1m', kind: 'ohlc-step', seconds: 60 },
  { id: '2m', label: '2m', kind: 'ohlc-step', seconds: 120 },
  { id: '3m', label: '3m', kind: 'ohlc-step', seconds: 180 },
  { id: '5m', label: '5m', kind: 'ohlc-step', seconds: 300 },
  { id: '10m', label: '10m', kind: 'ohlc-step', seconds: 600 },
  { id: '15m', label: '15m', kind: 'ohlc-step', seconds: 900 },
  { id: '30m', label: '30m', kind: 'ohlc-step', seconds: 1800 },
  { id: '45m', label: '45m', kind: 'ohlc-step', seconds: 2700 },
  { id: '1h', label: '1h', kind: 'ohlc-step', seconds: 3600 },
  { id: '2h', label: '2h', kind: 'ohlc-step', seconds: 7200 },
  { id: '3h', label: '3h', kind: 'ohlc-step', seconds: 10_800 },
  { id: '4h', label: '4h', kind: 'ohlc-step', seconds: 14_400 },
  { id: '1D', label: '1D', kind: 'ohlc-step', seconds: 86_400 },
  // Extension for weekly chart alignment (not shown on the original desktop list).
  { id: '1W', label: '1W', kind: 'ohlc-step', seconds: 604_800 },
];

export type ReplayDataMode = 'candle' | 'aggregate-trade';

export interface ReplaySnapshot {
  timeframe: Timeframe;
  /** Immutable historical candles used for this session (loaded dataset). */
  candles: Candle[];
  /**
   * Starting-point convention: index of the selected candle in `candles`.
   * That candle is treated as the last fully visible bar at session start.
   */
  startIndex: number;
  /** Fixed Replay end boundary in Unix milliseconds (inclusive). */
  endTimeMs: number;
}

export interface ReplayProgress {
  /** Count of processed / revealed records. */
  current: number;
  /** Total records in the loaded dataset (or known candle snapshot). */
  total: number;
  /** When true, `total` is only the currently loaded trade buffer. */
  totalIsLoadedOnly?: boolean;
}

export interface ReplaySessionState {
  status: ReplayStatus;
  speed: ReplaySpeed;
  intervalId: ReplayIntervalId;
  dataMode: ReplayDataMode;
  toolbarVisible: boolean;
  candidateTime: number | null;
  snapshot: ReplaySnapshot | null;
  /** 1-based playback position within snapshot.candles (candle mode). */
  position: number;
  /** Aggregate-trade records processed in the active trade session. */
  tradeProcessed: number;
  /** Aggregate-trade records currently loaded in memory. */
  tradeLoaded: number;
  error: string | null;
}
