import { create } from 'zustand';

import { DEFAULT_TIMEFRAME } from '../constants/market';
import {
  createDefaultAlertRule,
  createEmptyAlertsConfig,
  toAlertTimeframe,
  type AlertEventRecord,
  type AlertRule,
  type AlertsConfig,
  type AlertsTabId,
  type DestinationKind,
  type DestinationRecord,
  type EmailDestinationConfig,
} from '../types/alerts';
import type { ChartTimeframe } from '../types/chart';
import type { AlertSignalFilter } from '../types/signals';
import {
  deleteDestinationSecret,
  loadAlertsPublicState,
  saveAlertsPublicState,
  saveDestinationSecret,
} from '../services/alerts/alertPersistence';
import { maskDestinationUrl } from '../utils/alertValidation';
import { mergeRemoteEmailStatus } from '../utils/emailDraftMerge';

function cloneConfig(config: AlertsConfig): AlertsConfig {
  return JSON.parse(JSON.stringify(config)) as AlertsConfig;
}

function configsEqual(a: AlertsConfig, b: AlertsConfig): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

interface AlertsStore {
  hydrated: boolean;
  panelOpen: boolean;
  activeTab: AlertsTabId;
  saved: AlertsConfig;
  draft: AlertsConfig;
  dirty: boolean;
  saving: boolean;
  error: string | null;
  discardOpen: boolean;
  closeConfirmOpen: boolean;
  recentEvents: AlertEventRecord[];
  lastEvaluated: Record<string, number>;
  recentEventIds: string[];
  notice: string | null;
  /** True while the user is editing the Destinations email field. */
  emailEditActive: boolean;

  hydrate: (timeframe?: ChartTimeframe) => Promise<void>;
  openPanel: (tab?: AlertsTabId) => void;
  requestClosePanel: () => void;
  forceClosePanel: () => void;
  setActiveTab: (tab: AlertsTabId) => void;
  setNotice: (message: string | null) => void;

  updateDraftRule: (patch: Partial<AlertRule>) => void;
  setDraftSide: (side: AlertSignalFilter) => void;
  setDraftTimeframe: (timeframe: ChartTimeframe) => void;
  setDraftChannel: (
    channel: keyof AlertRule['channels'],
    enabled: boolean,
  ) => void;
  removeDraftRule: () => void;
  ensureDraftRule: (timeframe: ChartTimeframe) => void;

  setDraftEmail: (address: string) => void;
  beginEmailEdit: () => void;
  applyRemoteEmailStatus: (status: {
    email: string | null;
    verified: boolean;
    verifiedAt?: string | null;
    awaitingVerification?: boolean;
    confirmationAvailable?: boolean;
  }) => void;
  addDestination: (
    kind: DestinationKind,
    url: string,
  ) => Promise<{ ok: boolean; message: string }>;
  removeDestination: (id: string) => Promise<void>;

  saveDraft: () => Promise<{ ok: boolean; message: string }>;
  discardDraft: () => void;
  openDiscard: () => void;
  closeDiscard: () => void;
  keepEditing: () => void;

  pushEvent: (event: AlertEventRecord) => void;
  setEvaluationCursor: (
    lastEvaluated: Record<string, number>,
    recentEventIds: string[],
  ) => Promise<void>;
}

const empty = createEmptyAlertsConfig(toAlertTimeframe(DEFAULT_TIMEFRAME));

export const useAlertsStore = create<AlertsStore>((set, get) => ({
  hydrated: false,
  panelOpen: false,
  activeTab: 'this-chart',
  saved: empty,
  draft: cloneConfig(empty),
  dirty: false,
  saving: false,
  error: null,
  discardOpen: false,
  closeConfirmOpen: false,
  recentEvents: [],
  lastEvaluated: {},
  recentEventIds: [],
  notice: null,
  emailEditActive: false,

  hydrate: async (timeframe = toAlertTimeframe(DEFAULT_TIMEFRAME)) => {
    const loaded = await loadAlertsPublicState(toAlertTimeframe(timeframe));
    set({
      hydrated: true,
      saved: loaded.saved,
      draft: cloneConfig(loaded.saved),
      dirty: false,
      lastEvaluated: loaded.lastEvaluated,
      recentEventIds: loaded.recentEventIds,
      error: null,
      emailEditActive: false,
    });
  },

  openPanel: (tab = 'this-chart') =>
    set({ panelOpen: true, activeTab: tab, notice: null }),

  requestClosePanel: () => {
    if (get().dirty) {
      set({ closeConfirmOpen: true });
      return;
    }
    set({ panelOpen: false, closeConfirmOpen: false, discardOpen: false });
  },

  forceClosePanel: () =>
    set({
      panelOpen: false,
      closeConfirmOpen: false,
      discardOpen: false,
    }),

  setActiveTab: (tab) => set({ activeTab: tab }),

  setNotice: (message) => set({ notice: message }),

  updateDraftRule: (patch) => {
    const draft = cloneConfig(get().draft);
    if (draft.rules.length === 0) {
      draft.rules = [createDefaultAlertRule(toAlertTimeframe(DEFAULT_TIMEFRAME))];
    }
    draft.rules[0] = { ...draft.rules[0], ...patch, symbol: 'BTCUSDT', displaySymbol: 'BTC/USDT', strategyId: 'demo-ema-9-21' };
    set({ draft, dirty: !configsEqual(get().saved, draft) });
  },

  setDraftSide: (side) => get().updateDraftRule({ side }),

  setDraftTimeframe: (timeframe) => get().updateDraftRule({ timeframe }),

  setDraftChannel: (channel, enabled) => {
    const draft = cloneConfig(get().draft);
    if (draft.rules.length === 0) {
      draft.rules = [createDefaultAlertRule(toAlertTimeframe(DEFAULT_TIMEFRAME))];
    }
    draft.rules[0] = {
      ...draft.rules[0],
      channels: { ...draft.rules[0].channels, [channel]: enabled },
    };
    set({ draft, dirty: !configsEqual(get().saved, draft) });
  },

  removeDraftRule: () => {
    const draft = cloneConfig(get().draft);
    draft.rules = [];
    set({ draft, dirty: !configsEqual(get().saved, draft) });
  },

  ensureDraftRule: (timeframe) => {
    const draft = cloneConfig(get().draft);
    if (draft.rules.length === 0) {
      draft.rules = [createDefaultAlertRule(timeframe)];
      set({ draft, dirty: !configsEqual(get().saved, draft) });
    }
  },

  beginEmailEdit: () => set({ emailEditActive: true }),

  setDraftEmail: (address) => {
    const draft = cloneConfig(get().draft);
    // Keep raw keystrokes in draft; trim only for comparisons / submit paths.
    const nextAddress = address;
    const previous = draft.email?.address?.toLowerCase() ?? '';
    const changed = nextAddress.trim().toLowerCase() !== previous.trim();
    draft.email = nextAddress.trim().length > 0
      ? {
          address: nextAddress,
          verified: changed ? false : Boolean(draft.email?.verified),
          confirmationAvailable: true,
          awaitingVerification: changed
            ? false
            : Boolean(draft.email?.awaitingVerification),
          verifiedAt: changed ? null : draft.email?.verifiedAt ?? null,
        }
      : null;
    if (changed && draft.rules[0]) {
      draft.rules[0] = {
        ...draft.rules[0],
        channels: { ...draft.rules[0].channels, email: false },
      };
    }
    set({
      draft,
      dirty: !configsEqual(get().saved, draft),
      emailEditActive: true,
    });
  },

  applyRemoteEmailStatus: (status) => {
    const draft = cloneConfig(get().draft);
    const saved = cloneConfig(get().saved);
    const merged = mergeRemoteEmailStatus({
      draftEmail: draft.email,
      savedEmail: saved.email,
      status,
      emailEditActive: get().emailEditActive,
    });

    draft.email = merged.draftEmail;
    saved.email = merged.savedEmail;

    const verifiedForDraft =
      Boolean(merged.draftEmail?.verified) &&
      Boolean(merged.draftEmail?.address);

    if (draft.rules[0] && !verifiedForDraft) {
      draft.rules[0] = {
        ...draft.rules[0],
        channels: { ...draft.rules[0].channels, email: false },
      };
    }
    if (saved.rules[0] && !status.verified) {
      saved.rules[0] = {
        ...saved.rules[0],
        channels: { ...saved.rules[0].channels, email: false },
      };
    }

    set({
      draft,
      saved,
      dirty: !configsEqual(saved, draft),
      emailEditActive: merged.emailEditActive,
    });
  },

  addDestination: async (kind, url) => {
    const id = `dest-${kind}-${Date.now()}`;
    try {
      const secretKey = await saveDestinationSecret(id, url);
      const draft = cloneConfig(get().draft);
      const record: DestinationRecord = {
        id,
        kind,
        label: maskDestinationUrl(url),
        createdAt: Date.now(),
      };
      draft.destinations = [
        ...draft.destinations.filter((item) => item.kind !== kind),
        record,
      ];
      draft.secretKeys = { ...draft.secretKeys, [id]: secretKey };
      set({ draft, dirty: !configsEqual(get().saved, draft), error: null });
      return { ok: true, message: 'Destination added to draft. Save to activate.' };
    } catch {
      return {
        ok: false,
        message: 'Unable to store destination secret securely.',
      };
    }
  },

  removeDestination: async (id) => {
    await deleteDestinationSecret(id);
    const draft = cloneConfig(get().draft);
    draft.destinations = draft.destinations.filter((item) => item.id !== id);
    const { [id]: _removed, ...rest } = draft.secretKeys;
    draft.secretKeys = rest;
    // Also disable channels that no longer have destinations.
    if (draft.rules[0]) {
      const hasDiscord = draft.destinations.some((item) => item.kind === 'discord');
      const hasWebhook = draft.destinations.some((item) => item.kind === 'webhook');
      draft.rules[0] = {
        ...draft.rules[0],
        channels: {
          ...draft.rules[0].channels,
          discord: hasDiscord ? draft.rules[0].channels.discord : false,
          webhook: hasWebhook ? draft.rules[0].channels.webhook : false,
        },
      };
    }
    set({ draft, dirty: !configsEqual(get().saved, draft) });
  },

  saveDraft: async () => {
    const draft = cloneConfig(get().draft);
    if (draft.rules.length > 1) {
      draft.rules = draft.rules.slice(0, 1);
    }
    const { lastEvaluated, recentEventIds } = get();
    set({ saving: true, error: null });
    try {
      await saveAlertsPublicState({
        version: 1,
        saved: draft,
        lastEvaluated,
        recentEventIds,
      });
      set({
        saved: cloneConfig(draft),
        draft: cloneConfig(draft),
        dirty: false,
        saving: false,
        notice: 'Alert configuration saved.',
        closeConfirmOpen: false,
        discardOpen: false,
      });
      return { ok: true, message: 'Alert configuration saved.' };
    } catch {
      set({
        saving: false,
        error: 'Unable to persist alert configuration.',
      });
      return { ok: false, message: 'Unable to persist alert configuration.' };
    }
  },

  discardDraft: () => {
    const saved = get().saved;
    set({
      draft: cloneConfig(saved),
      dirty: false,
      discardOpen: false,
      closeConfirmOpen: false,
      notice: null,
      error: null,
      emailEditActive: false,
    });
  },

  openDiscard: () => set({ discardOpen: true }),
  closeDiscard: () => set({ discardOpen: false }),
  keepEditing: () => set({ discardOpen: false, closeConfirmOpen: false }),

  pushEvent: (event) =>
    set((state) => ({
      recentEvents: [event, ...state.recentEvents].slice(0, 30),
      notice: `${event.signal.side.toUpperCase()} · BTC/USDT · ${event.signal.timeframe}`,
    })),

  setEvaluationCursor: async (lastEvaluated, recentEventIds) => {
    const { saved } = get();
    set({ lastEvaluated, recentEventIds });
    try {
      await saveAlertsPublicState({
        version: 1,
        saved,
        lastEvaluated,
        recentEventIds,
      });
    } catch {
      // Non-fatal — in-memory cursor still advances.
    }
  },
}));

export type { EmailDestinationConfig };
