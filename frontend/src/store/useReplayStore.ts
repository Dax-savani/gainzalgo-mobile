import { create } from 'zustand';

import type { Timeframe } from '../types/market';
import {
  DEFAULT_REPLAY_SPEED,
  type ReplayDataMode,
  type ReplayIntervalId,
  type ReplaySessionState,
  type ReplaySnapshot,
  type ReplaySpeed,
  type ReplayStatus,
} from '../types/replay';
import { defaultIntervalForTimeframe } from '../utils/replayEngine';

interface ReplayStore extends ReplaySessionState {
  enterSelecting: (timeframe: Timeframe) => void;
  setCandidateTime: (time: number | null) => void;
  setLoading: () => void;
  beginSession: (
    snapshot: ReplaySnapshot,
    intervalId: ReplayIntervalId,
    dataMode: ReplayDataMode,
  ) => void;
  setStatus: (status: ReplayStatus) => void;
  setPosition: (position: number) => void;
  setSpeed: (speed: ReplaySpeed) => void;
  setIntervalId: (intervalId: ReplayIntervalId) => void;
  setDataMode: (mode: ReplayDataMode) => void;
  setTradeProgress: (processed: number, loaded: number) => void;
  setToolbarVisible: (visible: boolean) => void;
  setError: (message: string | null) => void;
  reset: () => void;
}

const inactiveState = (timeframe?: Timeframe): ReplaySessionState => ({
  status: 'inactive',
  speed: DEFAULT_REPLAY_SPEED,
  intervalId: defaultIntervalForTimeframe(timeframe ?? '15m'),
  dataMode: 'candle',
  toolbarVisible: true,
  candidateTime: null,
  snapshot: null,
  position: 0,
  tradeProcessed: 0,
  tradeLoaded: 0,
  error: null,
});

export const useReplayStore = create<ReplayStore>((set) => ({
  ...inactiveState(),

  enterSelecting: (timeframe) =>
    set({
      ...inactiveState(timeframe),
      status: 'selecting',
      intervalId: defaultIntervalForTimeframe(timeframe),
    }),

  setCandidateTime: (time) => set({ candidateTime: time }),

  setLoading: () => set({ status: 'loading', error: null }),

  beginSession: (snapshot, intervalId, dataMode) =>
    set({
      status: 'paused',
      snapshot,
      intervalId,
      dataMode,
      position: snapshot.startIndex + 1,
      candidateTime: snapshot.candles[snapshot.startIndex]?.time ?? null,
      tradeProcessed: 0,
      tradeLoaded: 0,
      toolbarVisible: true,
      error: null,
    }),

  setStatus: (status) => set({ status }),

  setPosition: (position) => set({ position }),

  setSpeed: (speed) => set({ speed }),

  setIntervalId: (intervalId) => set({ intervalId }),

  setDataMode: (mode) => set({ dataMode: mode }),

  setTradeProgress: (processed, loaded) =>
    set({ tradeProcessed: processed, tradeLoaded: loaded }),

  setToolbarVisible: (visible) => set({ toolbarVisible: visible }),

  setError: (message) => set({ error: message }),

  reset: () => set(inactiveState()),
}));

export function isReplayActive(status: ReplayStatus): boolean {
  return status !== 'inactive';
}

export function isReplayPlaybackActive(status: ReplayStatus): boolean {
  return (
    status === 'paused' ||
    status === 'playing' ||
    status === 'completed' ||
    status === 'loading' ||
    status === 'error'
  );
}
