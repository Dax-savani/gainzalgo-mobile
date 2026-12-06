import { useCallback, useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import {
  removeRemoteEmailDestination,
} from '../services/alerts/emailApiClient';
import {
  refreshEmailStatus,
  sendConfirmationEmail,
  sendTestAlertEmail,
} from '../services/alerts/emailDelivery';
import { useAlertsStore } from '../store/useAlertsStore';
import type { AlertsTabId } from '../types/alerts';
import type { ChartTimeframe } from '../types/chart';
import { toAlertTimeframe } from '../types/alerts';
import { validateDestinationUrl } from '../utils/alertValidation';
import { readDestinationSecret } from '../services/alerts/alertPersistence';
import { sendDiscordAlert } from '../services/alerts/discordDelivery';
import { sendGenericWebhook } from '../services/alerts/webhookDelivery';
import {
  DEMO_STRATEGY_ID,
  DEMO_STRATEGY_LABEL,
  type DemoSignal,
} from '../types/signals';

const EMAIL_POLL_MS = 8_000;
const EMAIL_POLL_MAX_MS = 5 * 60_000;

export function useAlerts(chartTimeframe: ChartTimeframe) {
  const hydrated = useAlertsStore((state) => state.hydrated);
  const panelOpen = useAlertsStore((state) => state.panelOpen);
  const activeTab = useAlertsStore((state) => state.activeTab);
  const saved = useAlertsStore((state) => state.saved);
  const draft = useAlertsStore((state) => state.draft);
  const dirty = useAlertsStore((state) => state.dirty);
  const saving = useAlertsStore((state) => state.saving);
  const error = useAlertsStore((state) => state.error);
  const discardOpen = useAlertsStore((state) => state.discardOpen);
  const closeConfirmOpen = useAlertsStore((state) => state.closeConfirmOpen);
  const notice = useAlertsStore((state) => state.notice);
  const recentEvents = useAlertsStore((state) => state.recentEvents);

  const hydrate = useAlertsStore((state) => state.hydrate);
  const openPanel = useAlertsStore((state) => state.openPanel);
  const requestClosePanel = useAlertsStore((state) => state.requestClosePanel);
  const forceClosePanel = useAlertsStore((state) => state.forceClosePanel);
  const setActiveTab = useAlertsStore((state) => state.setActiveTab);
  const setDraftSide = useAlertsStore((state) => state.setDraftSide);
  const setDraftTimeframe = useAlertsStore((state) => state.setDraftTimeframe);
  const setDraftChannel = useAlertsStore((state) => state.setDraftChannel);
  const removeDraftRule = useAlertsStore((state) => state.removeDraftRule);
  const ensureDraftRule = useAlertsStore((state) => state.ensureDraftRule);
  const setDraftEmail = useAlertsStore((state) => state.setDraftEmail);
  const beginEmailEdit = useAlertsStore((state) => state.beginEmailEdit);
  const applyRemoteEmailStatus = useAlertsStore(
    (state) => state.applyRemoteEmailStatus,
  );
  const addDestination = useAlertsStore((state) => state.addDestination);
  const removeDestination = useAlertsStore((state) => state.removeDestination);
  const saveDraft = useAlertsStore((state) => state.saveDraft);
  const discardDraft = useAlertsStore((state) => state.discardDraft);
  const openDiscard = useAlertsStore((state) => state.openDiscard);
  const closeDiscard = useAlertsStore((state) => state.closeDiscard);
  const keepEditing = useAlertsStore((state) => state.keepEditing);
  const setNotice = useAlertsStore((state) => state.setNotice);

  const pollStartedAt = useRef<number | null>(null);
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const syncInFlight = useRef(false);

  const syncEmailStatus = useCallback(async () => {
    if (syncInFlight.current) {
      return;
    }
    syncInFlight.current = true;
    try {
      const result = await refreshEmailStatus();
      if (result.status) {
        // Pass remote fields only. Never inject the local draft address into
        // the remote payload — that previously caused status sync to clobber
        // in-progress typing whenever this callback was recreated.
        applyRemoteEmailStatus({
          email: result.status.email,
          verified: result.status.verified,
          verifiedAt: result.status.verifiedAt,
          awaitingVerification: result.status.awaitingVerification,
          confirmationAvailable: result.status.serviceAvailable,
        });
        if (result.status.verified) {
          pollStartedAt.current = null;
        }
      }
    } finally {
      syncInFlight.current = false;
    }
  }, [applyRemoteEmailStatus]);

  const stopEmailPolling = useCallback(() => {
    if (pollTimer.current) {
      clearInterval(pollTimer.current);
      pollTimer.current = null;
    }
    pollStartedAt.current = null;
  }, []);

  const startEmailPolling = useCallback(() => {
    stopEmailPolling();
    pollStartedAt.current = Date.now();
    pollTimer.current = setInterval(() => {
      if (
        pollStartedAt.current != null &&
        Date.now() - pollStartedAt.current > EMAIL_POLL_MAX_MS
      ) {
        stopEmailPolling();
        return;
      }
      void syncEmailStatus();
    }, EMAIL_POLL_MS);
  }, [stopEmailPolling, syncEmailStatus]);

  useEffect(() => {
    if (!hydrated) {
      void hydrate(toAlertTimeframe(chartTimeframe));
    }
  }, [chartTimeframe, hydrate, hydrated]);

  useEffect(() => {
    if (!panelOpen) {
      stopEmailPolling();
      return;
    }
    // Sync once when the panel opens or the tab changes — not on every
    // draft email keystroke (syncEmailStatus is intentionally address-stable).
    void syncEmailStatus();
  }, [activeTab, panelOpen, stopEmailPolling, syncEmailStatus]);

  useEffect(() => {
    if (!panelOpen) {
      return;
    }
    if (draft.email?.awaitingVerification && !draft.email.verified) {
      startEmailPolling();
      return;
    }
    stopEmailPolling();
  }, [
    draft.email?.awaitingVerification,
    draft.email?.verified,
    panelOpen,
    startEmailPolling,
    stopEmailPolling,
  ]);

  useEffect(() => {
    const onAppState = (state: AppStateStatus) => {
      if (state === 'active' && panelOpen) {
        void syncEmailStatus();
      }
      if (state !== 'active') {
        stopEmailPolling();
      }
    };
    const sub = AppState.addEventListener('change', onAppState);
    return () => {
      sub.remove();
      stopEmailPolling();
    };
  }, [panelOpen, stopEmailPolling, syncEmailStatus]);

  const openAlerts = useCallback(
    (tab?: AlertsTabId) => {
      ensureDraftRule(toAlertTimeframe(chartTimeframe));
      openPanel(tab);
      void syncEmailStatus();
    },
    [chartTimeframe, ensureDraftRule, openPanel, syncEmailStatus],
  );

  const addDestinationValidated = useCallback(
    async (kind: 'discord' | 'webhook', url: string) => {
      const validationError = validateDestinationUrl(kind, url);
      if (validationError) {
        return { ok: false, message: validationError };
      }
      return addDestination(kind, url);
    },
    [addDestination],
  );

  const requestConfirmation = useCallback(
    async (email: string) => {
      const normalized = email.trim().toLowerCase();
      const result = await sendConfirmationEmail(normalized);
      if (result.ok) {
        setDraftEmail(normalized);
        applyRemoteEmailStatus({
          email: normalized,
          verified: false,
          awaitingVerification: true,
          confirmationAvailable: true,
        });
        startEmailPolling();
      }
      return result;
    },
    [applyRemoteEmailStatus, setDraftEmail, startEmailPolling],
  );

  const sendTestEmail = useCallback(async () => {
    return sendTestAlertEmail();
  }, []);

  const removeEmailDestination = useCallback(async () => {
    const remote = await removeRemoteEmailDestination();
    setDraftEmail('');
    applyRemoteEmailStatus({
      email: null,
      verified: false,
      awaitingVerification: false,
      confirmationAvailable: true,
    });
    return remote;
  }, [applyRemoteEmailStatus, setDraftEmail]);

  const sendTestDestination = useCallback(
    async (destinationId: string) => {
      const dest = saved.destinations.find((item) => item.id === destinationId);
      if (!dest) {
        return { ok: false, message: 'Save the destination before testing.' };
      }
      const secret = await readDestinationSecret(destinationId);
      if (!secret) {
        return { ok: false, message: 'Destination secret is unavailable.' };
      }
      const signal: DemoSignal = {
        side: 'buy',
        symbol: 'BTCUSDT',
        timeframe: chartTimeframe,
        strategyId: DEMO_STRATEGY_ID,
        strategyLabel: DEMO_STRATEGY_LABEL,
        candleTime: Math.floor(Date.now() / 1000),
        signalPrice: 0,
        generatedAt: Date.now(),
        isDemoStrategy: true,
      };
      if (dest.kind === 'discord') {
        const result = await sendDiscordAlert({
          webhookUrl: secret,
          signal,
          isTest: true,
        });
        return { ok: result.ok, message: result.message };
      }
      const result = await sendGenericWebhook({
        webhookUrl: secret,
        signal,
        eventId: `test-${Date.now()}`,
        isTest: true,
      });
      return { ok: result.ok, message: result.message };
    },
    [chartTimeframe, saved.destinations],
  );

  const draftRule = draft.rules[0] ?? null;
  const savedRule = saved.rules[0] ?? null;
  const hasDiscord = draft.destinations.some((item) => item.kind === 'discord');
  const hasWebhook = draft.destinations.some((item) => item.kind === 'webhook');
  const hasEmail = Boolean(draft.email?.verified && draft.email.address);

  return {
    hydrated,
    panelOpen,
    activeTab,
    saved,
    draft,
    dirty,
    saving,
    error,
    discardOpen,
    closeConfirmOpen,
    notice,
    recentEvents,
    draftRule,
    savedRule,
    hasDiscord,
    hasWebhook,
    hasEmail,
    openAlerts,
    requestClosePanel,
    forceClosePanel,
    setActiveTab,
    setDraftSide,
    setDraftTimeframe,
    setDraftChannel,
    removeDraftRule,
    ensureDraftRule,
    setDraftEmail,
    beginEmailEdit,
    addDestinationValidated,
    removeDestination,
    saveDraft,
    discardDraft,
    openDiscard,
    closeDiscard,
    keepEditing,
    setNotice,
    sendTestDestination,
    syncEmailStatus,
    requestConfirmation,
    sendTestEmail,
    removeEmailDestination,
  };
}
