import { create } from 'zustand';

import {
  DEFAULT_ASSET_LABEL,
  DEFAULT_ASSET_SYMBOL,
  DEFAULT_TIMEFRAME,
  SUPPORTED_INSTRUMENT,
} from '../constants/market';
import type { AssetSymbol, Timeframe } from '../types/market';

interface AppState {
  /** Locked to the demo's single supported instrument. */
  selectedSymbol: AssetSymbol;
  selectedLabel: string;
  selectedTimeframe: Timeframe;
  setSelectedTimeframe: (timeframe: Timeframe) => void;
}

/**
 * Shared UI state for the single-pair demo.
 * Phase 2 uses deterministic demo candles. Live/replay buffers arrive in later phases.
 */
export const useAppStore = create<AppState>((set) => ({
  selectedSymbol: DEFAULT_ASSET_SYMBOL,
  selectedLabel: DEFAULT_ASSET_LABEL,
  selectedTimeframe: DEFAULT_TIMEFRAME,
  setSelectedTimeframe: (timeframe) => set({ selectedTimeframe: timeframe }),
}));

export function getSupportedInstrumentLabel(): string {
  return SUPPORTED_INSTRUMENT.displaySymbol;
}
