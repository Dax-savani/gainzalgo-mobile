import { CHART_TIMEFRAMES, type ChartTimeframe } from './chart';
import type { AlertSignalFilter, DemoSignal } from './signals';

export function toAlertTimeframe(value: string): ChartTimeframe {
  if ((CHART_TIMEFRAMES as readonly string[]).includes(value)) {
    return value as ChartTimeframe;
  }
  return '15m';
}

export type AlertsTabId = 'this-chart' | 'all-alerts' | 'destinations';

export type DestinationKind = 'discord' | 'webhook';

export type DeliveryStatus =
  | 'generated'
  | 'matched'
  | 'attempted'
  | 'success'
  | 'failed'
  | 'unavailable'
  | 'skipped';

export interface AlertChannels {
  email: boolean;
  discord: boolean;
  webhook: boolean;
}

export interface AlertRule {
  id: string;
  symbol: 'BTCUSDT';
  displaySymbol: 'BTC/USDT';
  timeframe: ChartTimeframe;
  strategyId: 'demo-ema-9-21';
  side: AlertSignalFilter;
  channels: AlertChannels;
}

export interface DestinationRecord {
  id: string;
  kind: DestinationKind;
  /** Masked display label only — never the full secret URL. */
  label: string;
  createdAt: number;
}

export interface EmailDestinationConfig {
  address: string;
  /** Authoritative verification comes from the email backend; local cache only. */
  verified: boolean;
  confirmationAvailable: boolean;
  verifiedAt?: string | null;
  awaitingVerification?: boolean;
}

export interface AlertsConfig {
  version: 1;
  rules: AlertRule[];
  destinations: DestinationRecord[];
  email: EmailDestinationConfig | null;
  /** SecureStore keys for destination secrets (not the secrets themselves). */
  secretKeys: Record<string, string>;
}

export interface AlertEventRecord {
  eventId: string;
  signal: DemoSignal;
  ruleId: string;
  delivery: {
    email: DeliveryStatus;
    discord: DeliveryStatus;
    webhook: DeliveryStatus;
  };
  createdAt: number;
  note?: string;
}

export interface AlertsPersistedPublic {
  version: 1;
  saved: AlertsConfig;
  lastEvaluated: Record<string, number>;
  recentEventIds: string[];
}

export function createDefaultAlertRule(
  timeframe: ChartTimeframe,
): AlertRule {
  return {
    id: 'rule-btcusdt-default',
    symbol: 'BTCUSDT',
    displaySymbol: 'BTC/USDT',
    timeframe,
    strategyId: 'demo-ema-9-21',
    side: 'both',
    channels: {
      email: false,
      discord: false,
      webhook: false,
    },
  };
}

export function createEmptyAlertsConfig(
  timeframe: ChartTimeframe,
): AlertsConfig {
  return {
    version: 1,
    rules: [createDefaultAlertRule(timeframe)],
    destinations: [],
    email: null,
    secretKeys: {},
  };
}
