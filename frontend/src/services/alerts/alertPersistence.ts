import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import { DEFAULT_TIMEFRAME } from '../../constants/market';
import {
  createEmptyAlertsConfig,
  toAlertTimeframe,
  type AlertRule,
  type AlertsConfig,
  type AlertsPersistedPublic,
  type DestinationKind,
} from '../../types/alerts';
import type { ChartTimeframe } from '../../types/chart';
import { isChartTimeframe } from '../../types/chart';
import type { AlertSignalFilter } from '../../types/signals';

const PUBLIC_KEY = 'gainzalgo.alerts.v1';
const SECRET_PREFIX = 'gainzalgo.alert.dest.';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseConfig(value: unknown, fallbackTf: ChartTimeframe): AlertsConfig {
  if (!isRecord(value) || value.version !== 1) {
    return createEmptyAlertsConfig(fallbackTf);
  }
  const rules = Array.isArray(value.rules) ? value.rules : [];
  const normalizedRules: AlertRule[] = rules
    .filter(isRecord)
    .map((rule, index) => {
      const timeframe =
        typeof rule.timeframe === 'string' && isChartTimeframe(rule.timeframe)
          ? rule.timeframe
          : toAlertTimeframe(fallbackTf);
      const side: AlertSignalFilter =
        rule.side === 'buy' || rule.side === 'sell' || rule.side === 'both'
          ? rule.side
          : 'both';
      const channels = isRecord(rule.channels) ? rule.channels : {};
      return {
        id: typeof rule.id === 'string' ? rule.id : `rule-${index}`,
        symbol: 'BTCUSDT' as const,
        displaySymbol: 'BTC/USDT' as const,
        timeframe,
        strategyId: 'demo-ema-9-21' as const,
        side,
        channels: {
          email: channels.email === true,
          discord: channels.discord === true,
          webhook: channels.webhook === true,
        },
      };
    })
    // Single-pair demo: keep at most one BTC/USDT rule.
    .slice(0, 1);

  const destinations = Array.isArray(value.destinations)
    ? value.destinations
        .filter(isRecord)
        .map((item, index) => ({
          id: typeof item.id === 'string' ? item.id : `dest-${index}`,
          kind:
            item.kind === 'discord' || item.kind === 'webhook'
              ? (item.kind as DestinationKind)
              : ('webhook' as DestinationKind),
          label: typeof item.label === 'string' ? item.label : 'destination',
          createdAt:
            typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
        }))
    : [];

  const email =
    isRecord(value.email) && typeof value.email.address === 'string'
      ? {
          address: value.email.address,
          verified: false,
          confirmationAvailable: false,
        }
      : null;

  const secretKeys = isRecord(value.secretKeys)
    ? Object.fromEntries(
        Object.entries(value.secretKeys).filter(
          (entry): entry is [string, string] => typeof entry[1] === 'string',
        ),
      )
    : {};

  return {
    version: 1,
    rules:
      normalizedRules.length > 0
        ? normalizedRules
        : createEmptyAlertsConfig(toAlertTimeframe(fallbackTf)).rules,
    destinations,
    email,
    secretKeys,
  };
}

export async function loadAlertsPublicState(
  fallbackTf: ChartTimeframe = toAlertTimeframe(DEFAULT_TIMEFRAME),
): Promise<AlertsPersistedPublic> {
  try {
    const raw = await AsyncStorage.getItem(PUBLIC_KEY);
    if (!raw) {
      return {
        version: 1,
        saved: createEmptyAlertsConfig(fallbackTf),
        lastEvaluated: {},
        recentEventIds: [],
      };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return {
        version: 1,
        saved: createEmptyAlertsConfig(fallbackTf),
        lastEvaluated: {},
        recentEventIds: [],
      };
    }
    const lastEvaluated = isRecord(parsed.lastEvaluated)
      ? Object.fromEntries(
          Object.entries(parsed.lastEvaluated).filter(
            (entry): entry is [string, number] => typeof entry[1] === 'number',
          ),
        )
      : {};
    const recentEventIds = Array.isArray(parsed.recentEventIds)
      ? parsed.recentEventIds.filter(
          (item): item is string => typeof item === 'string',
        )
      : [];
    return {
      version: 1,
      saved: parseConfig(parsed.saved, fallbackTf),
      lastEvaluated,
      recentEventIds,
    };
  } catch {
    return {
      version: 1,
      saved: createEmptyAlertsConfig(fallbackTf),
      lastEvaluated: {},
      recentEventIds: [],
    };
  }
}

export async function saveAlertsPublicState(
  state: AlertsPersistedPublic,
): Promise<void> {
  await AsyncStorage.setItem(PUBLIC_KEY, JSON.stringify(state));
}

export function destinationSecretKey(destinationId: string): string {
  return `${SECRET_PREFIX}${destinationId}`;
}

export async function saveDestinationSecret(
  destinationId: string,
  url: string,
): Promise<string> {
  const key = destinationSecretKey(destinationId);
  await SecureStore.setItemAsync(key, url.trim());
  return key;
}

export async function readDestinationSecret(
  destinationId: string,
): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(destinationSecretKey(destinationId));
  } catch {
    return null;
  }
}

export async function deleteDestinationSecret(
  destinationId: string,
): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(destinationSecretKey(destinationId));
  } catch {
    // Ignore missing keys.
  }
}
