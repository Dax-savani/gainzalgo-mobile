import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { SUPPORTED_INSTRUMENT } from '../constants/market';
import {
  createBinanceKlineSocket,
  fetchHistoricalKlines,
  fetchHistoricalKlinesRange,
  MAX_LIVE_CANDLES,
  RECONNECT_BASE_MS,
  RECONNECT_MAX_MS,
  STALE_STREAM_MS,
  type KlineSocketClient,
} from '../services/marketData';
import { MarketDataServiceError } from '../services/marketData/errors';
import type {
  ChartDataViewMode,
  MarketUiStatus,
  TradingChartHandle,
} from '../types/chart';
import { toMarketUiStatus } from '../types/chart';
import type {
  AssetSymbol,
  Candle,
  MarketConnectionStatus,
  Timeframe,
} from '../types/market';
import { applyLiveCandle, mergeCandleSeries } from '../utils/mergeLiveCandle';
import { toUserFacingMarketError } from '../utils/marketDataErrors';
import { boundCandleHistory, normalizeCandles } from '../utils/normalizeCandles';

export interface UseMarketDataResult {
  symbol: AssetSymbol;
  timeframe: Timeframe;
  candles: Candle[];
  latestCandle: Candle | null;
  connectionStatus: MarketConnectionStatus;
  uiStatus: MarketUiStatus;
  isLoading: boolean;
  error: string | null;
  lastEventAt: number | null;
  liveUpdatesPaused: boolean;
  retry: () => void;
  setLiveUpdatesPaused: (paused: boolean) => void;
  replaceVisibleDataset: (
    candles: Candle[],
    view?: ChartDataViewMode,
  ) => void;
  restoreLiveDataset: (view?: ChartDataViewMode) => Candle[];
  getLiveCandles: () => Candle[];
  bindChartHandle: (handle: TradingChartHandle | null) => void;
}

function computeBackoffMs(attempt: number): number {
  const exp = Math.min(
    RECONNECT_MAX_MS,
    RECONNECT_BASE_MS * 2 ** Math.max(0, attempt),
  );
  const jitter = Math.floor(Math.random() * (exp * 0.3));
  return Math.min(RECONNECT_MAX_MS, exp + jitter);
}

export function useMarketData(timeframe: Timeframe): UseMarketDataResult {
  const [candles, setCandles] = useState<Candle[]>([]);
  const [latestCandle, setLatestCandle] = useState<Candle | null>(null);
  const [connectionStatus, setConnectionStatus] =
    useState<MarketConnectionStatus>('idle');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastEventAt, setLastEventAt] = useState<number | null>(null);
  const [hasFreshLiveEvent, setHasFreshLiveEvent] = useState(false);
  const [liveUpdatesPaused, setLiveUpdatesPausedState] = useState(false);
  const [sessionNonce, setSessionNonce] = useState(0);

  const liveCandlesRef = useRef<Candle[]>([]);
  const visibleCandlesRef = useRef<Candle[]>([]);
  const socketRef = useRef<KlineSocketClient | null>(null);
  const chartHandleRef = useRef<TradingChartHandle | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sessionIdRef = useRef(0);
  const timeframeRef = useRef(timeframe);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const staleTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamBufferRef = useRef<Candle[]>([]);
  const historicalReadyRef = useRef(false);
  const liveUpdatesPausedRef = useRef(false);
  const appStateRef = useRef<AppStateStatus>('active');
  const lastEventAtRef = useRef<number | null>(null);

  const connectSocketRef = useRef<(sessionId: number, tf: Timeframe) => void>(
    () => undefined,
  );
  const scheduleReconnectRef = useRef<(sessionId: number, tf: Timeframe) => void>(
    () => undefined,
  );

  timeframeRef.current = timeframe;

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const clearStaleTimer = useCallback(() => {
    if (staleTimerRef.current) {
      clearInterval(staleTimerRef.current);
      staleTimerRef.current = null;
    }
  }, []);

  const disconnectSocket = useCallback(() => {
    socketRef.current?.disconnect();
    socketRef.current = null;
  }, []);

  const publishVisibleCandles = useCallback(
    (next: Candle[], view: ChartDataViewMode = 'reset') => {
      visibleCandlesRef.current = next;
      setCandles(next);
      setLatestCandle(next.length > 0 ? next[next.length - 1] : null);
      chartHandleRef.current?.setData(next, view);
    },
    [],
  );

  const applyBufferedEvents = useCallback((sessionId: number) => {
    if (sessionId !== sessionIdRef.current) {
      return;
    }
    const buffered = streamBufferRef.current;
    streamBufferRef.current = [];
    if (buffered.length === 0) {
      return;
    }

    let working = liveCandlesRef.current;
    const tipTime = working[working.length - 1]?.time ?? Number.NEGATIVE_INFINITY;

    // Drop stale buffered events that are older than the historical tip so the
    // first live message cannot rewrite newer REST candles.
    const ordered = buffered
      .filter((event) => event.time >= tipTime)
      .sort((a, b) => a.time - b.time);

    for (const event of ordered) {
      const result = applyLiveCandle(working, event, MAX_LIVE_CANDLES);
      if (result.action === 'ignore') {
        continue;
      }
      working = result.candles;
      if (!liveUpdatesPausedRef.current) {
        if (result.action === 'update') {
          chartHandleRef.current?.updateCandle(result.candle);
        } else {
          chartHandleRef.current?.appendCandle(result.candle);
        }
      }
    }

    liveCandlesRef.current = working;
    if (liveUpdatesPausedRef.current) {
      // Keep the hidden live buffer current; never touch visible Replay chart state.
      return;
    }
    visibleCandlesRef.current = working;
    setCandles(working);
    setLatestCandle(working[working.length - 1] ?? null);
  }, []);

  const handleLiveCandle = useCallback((sessionId: number, candle: Candle) => {
    if (sessionId !== sessionIdRef.current) {
      return;
    }

    if (!historicalReadyRef.current) {
      streamBufferRef.current.push(candle);
      return;
    }

    const result = applyLiveCandle(
      liveCandlesRef.current,
      candle,
      MAX_LIVE_CANDLES,
    );
    if (result.action === 'ignore') {
      return;
    }

    // Always advance the hidden live dataset, even during Replay.
    liveCandlesRef.current = result.candles;
    const now = Date.now();
    lastEventAtRef.current = now;

    if (liveUpdatesPausedRef.current) {
      return;
    }

    setLastEventAt(now);
    setHasFreshLiveEvent(true);
    setLatestCandle(result.candle);
    setError(null);
    visibleCandlesRef.current = result.candles;
    if (result.action === 'update') {
      chartHandleRef.current?.updateCandle(result.candle);
    } else {
      chartHandleRef.current?.appendCandle(result.candle);
    }
  }, []);

  const reconcileGap = useCallback(
    async (sessionId: number, activeTimeframe: Timeframe) => {
      const last = liveCandlesRef.current[liveCandlesRef.current.length - 1];
      if (!last) {
        return;
      }

      try {
        const gapCandles = await fetchHistoricalKlinesRange({
          timeframe: activeTimeframe,
          startTimeSec: last.time,
          endTimeSec: Math.floor(Date.now() / 1000) + 1,
          maxCandles: MAX_LIVE_CANDLES,
        });
        if (sessionId !== sessionIdRef.current) {
          return;
        }
        const merged = mergeCandleSeries(
          liveCandlesRef.current,
          gapCandles,
          MAX_LIVE_CANDLES,
        );
        liveCandlesRef.current = merged;
        if (!liveUpdatesPausedRef.current) {
          publishVisibleCandles(merged, 'preserve');
        }
      } catch {
        // Non-fatal when cached candles remain on screen.
      }
    },
    [publishVisibleCandles],
  );

  connectSocketRef.current = (sessionId: number, activeTimeframe: Timeframe) => {
    disconnectSocket();
    setHasFreshLiveEvent(false);
    setConnectionStatus('connecting');

    const socket = createBinanceKlineSocket(activeTimeframe, {
      onCandle: (candle) => handleLiveCandle(sessionId, candle),
      onStatus: (status) => {
        if (sessionId !== sessionIdRef.current) {
          return;
        }
        setConnectionStatus(status);
        if (status === 'connected') {
          reconnectAttemptRef.current = 0;
          clearReconnectTimer();
        }
        if (status === 'disconnected' || status === 'error') {
          setHasFreshLiveEvent(false);
          scheduleReconnectRef.current(sessionId, activeTimeframe);
        }
      },
      onError: (err) => {
        if (sessionId !== sessionIdRef.current) {
          return;
        }
        if (liveCandlesRef.current.length === 0) {
          setError(toUserFacingMarketError(err));
        }
      },
    });

    socketRef.current = socket;
    socket.connect();
  };

  scheduleReconnectRef.current = (
    sessionId: number,
    activeTimeframe: Timeframe,
  ) => {
    if (sessionId !== sessionIdRef.current) {
      return;
    }
    if (appStateRef.current !== 'active') {
      return;
    }
    clearReconnectTimer();
    setConnectionStatus('reconnecting');
    const attempt = reconnectAttemptRef.current;
    reconnectAttemptRef.current = attempt + 1;
    const delay = computeBackoffMs(attempt);

    reconnectTimerRef.current = setTimeout(() => {
      if (sessionId !== sessionIdRef.current) {
        return;
      }
      void (async () => {
        await reconcileGap(sessionId, activeTimeframe);
        if (sessionId !== sessionIdRef.current) {
          return;
        }
        connectSocketRef.current(sessionId, activeTimeframe);
      })();
    }, delay);
  };

  const startSession = useCallback(
    async (activeTimeframe: Timeframe) => {
      abortRef.current?.abort();
      clearReconnectTimer();
      clearStaleTimer();
      disconnectSocket();

      const sessionId = sessionIdRef.current + 1;
      sessionIdRef.current = sessionId;
      historicalReadyRef.current = false;
      streamBufferRef.current = [];
      reconnectAttemptRef.current = 0;
      setHasFreshLiveEvent(false);
      setIsLoading(true);
      setError(null);
      setConnectionStatus('connecting');

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const historical = await fetchHistoricalKlines({
          timeframe: activeTimeframe,
          limit: 1000,
          signal: controller.signal,
        });

        if (sessionId !== sessionIdRef.current) {
          return;
        }

        const normalized = boundCandleHistory(
          normalizeCandles(historical),
          MAX_LIVE_CANDLES,
        );
        liveCandlesRef.current = normalized;
        historicalReadyRef.current = true;
        setIsLoading(false);
        setError(null);

        if (!liveUpdatesPausedRef.current) {
          publishVisibleCandles(normalized);
        } else {
          setLatestCandle(normalized[normalized.length - 1] ?? null);
        }

        applyBufferedEvents(sessionId);
        connectSocketRef.current(sessionId, activeTimeframe);

        clearStaleTimer();
        staleTimerRef.current = setInterval(() => {
          if (sessionId !== sessionIdRef.current) {
            return;
          }
          const last = lastEventAtRef.current;
          if (
            last != null &&
            Date.now() - last > STALE_STREAM_MS &&
            socketRef.current?.getStatus() === 'connected'
          ) {
            setHasFreshLiveEvent(false);
            setConnectionStatus('reconnecting');
            disconnectSocket();
            scheduleReconnectRef.current(sessionId, activeTimeframe);
          }
        }, 5_000);
      } catch (err) {
        if (sessionId !== sessionIdRef.current) {
          return;
        }
        if (
          err instanceof MarketDataServiceError &&
          err.message.toLowerCase().includes('cancel')
        ) {
          return;
        }
        setIsLoading(false);
        setConnectionStatus('error');
        setHasFreshLiveEvent(false);
        setError(toUserFacingMarketError(err));
      }
    },
    [
      applyBufferedEvents,
      clearReconnectTimer,
      clearStaleTimer,
      disconnectSocket,
      publishVisibleCandles,
    ],
  );

  useEffect(() => {
    void startSession(timeframe);
    return () => {
      abortRef.current?.abort();
      clearReconnectTimer();
      clearStaleTimer();
      disconnectSocket();
      sessionIdRef.current += 1;
    };
  }, [
    timeframe,
    sessionNonce,
    startSession,
    clearReconnectTimer,
    clearStaleTimer,
    disconnectSocket,
  ]);

  useEffect(() => {
    const current = AppState.currentState;
    if (
      current === 'active' ||
      current === 'background' ||
      current === 'inactive'
    ) {
      appStateRef.current = current;
    }

    const onAppState = (next: AppStateStatus) => {
      const previous = appStateRef.current;
      appStateRef.current = next;
      if (previous.match(/inactive|background/) && next === 'active') {
        const sessionId = sessionIdRef.current;
        const activeTimeframe = timeframeRef.current;
        void (async () => {
          await reconcileGap(sessionId, activeTimeframe);
          if (sessionId !== sessionIdRef.current) {
            return;
          }
          if (socketRef.current?.getStatus() !== 'connected') {
            connectSocketRef.current(sessionId, activeTimeframe);
          }
        })();
      }
    };

    const subscription = AppState.addEventListener('change', onAppState);
    return () => {
      subscription.remove();
    };
  }, [reconcileGap]);

  const retry = useCallback(() => {
    setSessionNonce((value) => value + 1);
  }, []);

  const setLiveUpdatesPaused = useCallback(
    (paused: boolean) => {
      liveUpdatesPausedRef.current = paused;
      setLiveUpdatesPausedState(paused);
      if (!paused) {
        publishVisibleCandles(liveCandlesRef.current, 'reset');
      }
    },
    [publishVisibleCandles],
  );

  const replaceVisibleDataset = useCallback(
    (next: Candle[], view: ChartDataViewMode = 'preserve') => {
      const normalized = boundCandleHistory(
        normalizeCandles(next),
        MAX_LIVE_CANDLES,
      );
      publishVisibleCandles(normalized, view);
    },
    [publishVisibleCandles],
  );

  const restoreLiveDataset = useCallback(
    (view: ChartDataViewMode = 'reset') => {
      publishVisibleCandles(liveCandlesRef.current, view);
      return liveCandlesRef.current;
    },
    [publishVisibleCandles],
  );

  const bindChartHandle = useCallback((handle: TradingChartHandle | null) => {
    chartHandleRef.current = handle;
    if (handle && visibleCandlesRef.current.length > 0) {
      handle.setData(visibleCandlesRef.current, 'reset');
    }
  }, []);

  const uiStatus = toMarketUiStatus(connectionStatus, {
    isLoading,
    hasFreshLiveEvent,
    hasError: error != null,
    hasCandles: candles.length > 0,
  });

  return {
    symbol: SUPPORTED_INSTRUMENT.symbol,
    timeframe,
    candles,
    latestCandle,
    connectionStatus,
    uiStatus,
    isLoading,
    error,
    lastEventAt,
    liveUpdatesPaused,
    retry,
    setLiveUpdatesPaused,
    replaceVisibleDataset,
    restoreLiveDataset,
    getLiveCandles: () => liveCandlesRef.current,
    bindChartHandle,
  };
}
