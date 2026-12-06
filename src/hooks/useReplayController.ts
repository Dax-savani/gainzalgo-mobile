import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import {
  AGG_TRADES_BUFFER_CAP,
  fetchAggregateTradesChunk,
} from '../services/marketData/binanceAggTradesClient';
import {
  isReplayActive,
  useReplayStore,
} from '../store/useReplayStore';
import type { ChartDataViewMode } from '../types/chart';
import type { Candle, Timeframe } from '../types/market';
import type {
  ReplayDataMode,
  ReplayIntervalId,
  ReplaySpeed,
} from '../types/replay';
import {
  createReplaySnapshot,
  defaultIntervalForTimeframe,
  delayForSpeed,
  getCandleStepSize,
  getProgress,
  hasPlaybackHeadroom,
  hasRemaining,
  initialPosition,
  prepareHistoricalCandles,
  requiresAggregateTradeMode,
  skipForward,
  stepForward,
  visibleCandlesFromPosition,
} from '../utils/replayEngine';
import {
  appendTradesToSession,
  createTradeReplaySession,
  delayForTradeSpeed,
  intervalAdvanceMs,
  needsTradePrefetch,
  nextFetchFromId,
  nextFetchStartMs,
  skipToNextCandleBoundary,
  stepMarketWindow,
  stepOneTrade,
  tradeProgress,
  visibleCandlesFromTradeSession,
  type TradeReplaySession,
} from '../utils/tradeReplayEngine';

interface UseReplayControllerOptions {
  timeframe: Timeframe;
  getLiveCandles: () => Candle[];
  setLiveUpdatesPaused: (paused: boolean) => void;
  replaceVisibleDataset: (
    candles: Candle[],
    view?: ChartDataViewMode,
  ) => void;
  restoreLiveDataset: (view?: ChartDataViewMode) => Candle[];
}

export function useReplayController({
  timeframe,
  getLiveCandles,
  setLiveUpdatesPaused,
  replaceVisibleDataset,
  restoreLiveDataset,
}: UseReplayControllerOptions) {
  const status = useReplayStore((state) => state.status);
  const speed = useReplayStore((state) => state.speed);
  const intervalId = useReplayStore((state) => state.intervalId);
  const dataMode = useReplayStore((state) => state.dataMode);
  const toolbarVisible = useReplayStore((state) => state.toolbarVisible);
  const candidateTime = useReplayStore((state) => state.candidateTime);
  const snapshot = useReplayStore((state) => state.snapshot);
  const position = useReplayStore((state) => state.position);
  const tradeProcessed = useReplayStore((state) => state.tradeProcessed);
  const tradeLoaded = useReplayStore((state) => state.tradeLoaded);
  const error = useReplayStore((state) => state.error);

  const enterSelecting = useReplayStore((state) => state.enterSelecting);
  const setCandidateTime = useReplayStore((state) => state.setCandidateTime);
  const setLoading = useReplayStore((state) => state.setLoading);
  const beginSession = useReplayStore((state) => state.beginSession);
  const setStatus = useReplayStore((state) => state.setStatus);
  const setPosition = useReplayStore((state) => state.setPosition);
  const setSpeed = useReplayStore((state) => state.setSpeed);
  const setIntervalId = useReplayStore((state) => state.setIntervalId);
  const setDataMode = useReplayStore((state) => state.setDataMode);
  const setTradeProgress = useReplayStore((state) => state.setTradeProgress);
  const setToolbarVisible = useReplayStore((state) => state.setToolbarVisible);
  const setError = useReplayStore((state) => state.setError);
  const reset = useReplayStore((state) => state.reset);

  const [tradeVisibleCandles, setTradeVisibleCandles] = useState<Candle[] | null>(
    null,
  );

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionGenRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const prefetchRef = useRef(false);
  const statusRef = useRef(status);
  const speedRef = useRef(speed);
  const intervalIdRef = useRef(intervalId);
  const dataModeRef = useRef(dataMode);
  const positionRef = useRef(position);
  const snapshotRef = useRef(snapshot);
  const tradeSessionRef = useRef<TradeReplaySession | null>(null);

  statusRef.current = status;
  speedRef.current = speed;
  intervalIdRef.current = intervalId;
  dataModeRef.current = dataMode;
  positionRef.current = position;
  snapshotRef.current = snapshot;

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const cancelTradeRequests = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    prefetchRef.current = false;
  }, []);

  const publishCandlePosition = useCallback(
    (nextPosition: number, view: ChartDataViewMode = 'follow') => {
      const activeSnapshot = snapshotRef.current;
      if (!activeSnapshot) {
        return;
      }
      const clamped = Math.min(nextPosition, activeSnapshot.candles.length);
      setPosition(clamped);
      positionRef.current = clamped;
      replaceVisibleDataset(
        visibleCandlesFromPosition(activeSnapshot, clamped),
        view,
      );
      if (clamped >= activeSnapshot.candles.length) {
        statusRef.current = 'completed';
        setStatus('completed');
        clearTimer();
      }
    },
    [clearTimer, replaceVisibleDataset, setPosition, setStatus],
  );

  const publishTradeSession = useCallback(
    (session: TradeReplaySession, view: ChartDataViewMode = 'follow') => {
      tradeSessionRef.current = session;
      const visible = visibleCandlesFromTradeSession(session);
      setTradeVisibleCandles(visible);
      const progress = tradeProgress(session);
      setTradeProgress(progress.current, progress.total);
      replaceVisibleDataset(visible, view);
      if (session.reachedEnd && session.cursor >= session.trades.length) {
        statusRef.current = 'completed';
        setStatus('completed');
        clearTimer();
      }
    },
    [clearTimer, replaceVisibleDataset, setStatus, setTradeProgress],
  );

  const loadTradeChunk = useCallback(
    async (generation: number, session: TradeReplaySession) => {
      if (session.reachedEnd) {
        return session;
      }
      if (session.trades.length >= AGG_TRADES_BUFFER_CAP) {
        return session;
      }

      cancelTradeRequests();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const fromId = nextFetchFromId(session);
        const startTimeMs = nextFetchStartMs(session);
        const chunk = await fetchAggregateTradesChunk({
          startTimeMs,
          endTimeMs: session.endTimeMs,
          fromId,
          signal: controller.signal,
        });
        if (generation !== sessionGenRef.current) {
          return session;
        }
        let next = appendTradesToSession(session, chunk.trades);
        if (chunk.exhausted && chunk.trades.length === 0) {
          next = { ...next, reachedEnd: true };
        } else if (
          chunk.exhausted &&
          (chunk.trades[chunk.trades.length - 1]?.timestampMs ?? 0) >=
            session.endTimeMs
        ) {
          next = { ...next, reachedEnd: true };
        }
        // Trim oldest processed trades to keep memory bounded.
        if (next.trades.length > AGG_TRADES_BUFFER_CAP) {
          const drop = next.trades.length - AGG_TRADES_BUFFER_CAP;
          const trimmedCursor = Math.max(0, next.cursor - drop);
          next = {
            ...next,
            trades: next.trades.slice(drop),
            cursor: trimmedCursor,
          };
        }
        tradeSessionRef.current = next;
        setTradeProgress(next.processedCount, next.trades.length);
        return next;
      } catch (error) {
        if (generation !== sessionGenRef.current) {
          return session;
        }
        if (controller.signal.aborted) {
          return session;
        }
        const message =
          error instanceof Error
            ? error.message
            : 'Unable to load historical aggregate trades.';
        setError(message);
        statusRef.current = 'paused';
        setStatus('paused');
        clearTimer();
        return session;
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        prefetchRef.current = false;
      }
    },
    [cancelTradeRequests, clearTimer, setError, setStatus, setTradeProgress],
  );

  const ensureTradeBuffer = useCallback(
    async (generation: number) => {
      let session = tradeSessionRef.current;
      if (!session) {
        return null;
      }
      if (session.cursor < session.trades.length) {
        if (needsTradePrefetch(session) && !prefetchRef.current) {
          prefetchRef.current = true;
          void loadTradeChunk(generation, session).then((next) => {
            if (generation === sessionGenRef.current) {
              tradeSessionRef.current = next;
              setTradeProgress(next.processedCount, next.trades.length);
            }
          });
        }
        return session;
      }
      if (session.reachedEnd) {
        return session;
      }
      statusRef.current = 'loading';
      setStatus('loading');
      setError('Loading historical trades…');
      session = await loadTradeChunk(generation, session);
      if (generation !== sessionGenRef.current) {
        return null;
      }
      tradeSessionRef.current = session;
      if (session.cursor >= session.trades.length && !session.reachedEnd) {
        // Empty window — advance market time slightly by marking exhausted chunk.
        setError('No aggregate trades in this historical window.');
      } else {
        setError(null);
      }
      if (statusRef.current === 'loading') {
        statusRef.current = 'paused';
        setStatus('paused');
      }
      return session;
    },
    [loadTradeChunk, setError, setStatus, setTradeProgress],
  );

  const advanceTradeOnce = useCallback(
    async (generation: number, view: ChartDataViewMode = 'follow') => {
      let session = await ensureTradeBuffer(generation);
      if (!session || generation !== sessionGenRef.current) {
        return;
      }
      if (session.cursor >= session.trades.length && session.reachedEnd) {
        publishTradeSession({ ...session, reachedEnd: true }, view);
        return;
      }
      if (session.cursor >= session.trades.length) {
        statusRef.current = 'paused';
        setStatus('paused');
        setError('Loading historical trades…');
        return;
      }

      const interval = intervalIdRef.current;
      if (interval === '1tick') {
        session = stepOneTrade(session);
      } else {
        const windowMs = intervalAdvanceMs(interval, timeframe) ?? 350;
        session = stepMarketWindow(session, windowMs);
      }
      publishTradeSession(session, view);
    },
    [ensureTradeBuffer, publishTradeSession, setError, setStatus, timeframe],
  );

  const scheduleNextTick = useCallback(() => {
    clearTimer();
    const generation = sessionGenRef.current;
    const tradeMode = dataModeRef.current === 'aggregate-trade';
    const delay = tradeMode
      ? delayForTradeSpeed(speedRef.current)
      : delayForSpeed(speedRef.current);

    timerRef.current = setTimeout(() => {
      void (async () => {
        if (generation !== sessionGenRef.current) {
          return;
        }
        if (statusRef.current !== 'playing') {
          return;
        }

        if (dataModeRef.current === 'aggregate-trade') {
          await advanceTradeOnce(generation, 'follow');
          if (
            generation === sessionGenRef.current &&
            statusRef.current === 'playing'
          ) {
            scheduleNextTick();
          }
          return;
        }

        const activeSnapshot = snapshotRef.current;
        if (!activeSnapshot) {
          return;
        }
        const stepSize =
          getCandleStepSize(activeSnapshot.timeframe, intervalIdRef.current) ??
          1;
        const next = stepForward(
          positionRef.current,
          activeSnapshot.candles.length,
          stepSize,
        );
        publishCandlePosition(next, 'follow');
        if (
          next < activeSnapshot.candles.length &&
          statusRef.current === 'playing'
        ) {
          scheduleNextTick();
        }
      })();
    }, delay);
  }, [advanceTradeOnce, clearTimer, publishCandlePosition]);

  const startTradeSession = useCallback(
    async (
      generation: number,
      nextSnapshot: NonNullable<typeof snapshot>,
      interval: ReplayIntervalId,
    ) => {
      const baseCandles = visibleCandlesFromPosition(
        nextSnapshot,
        initialPosition(nextSnapshot),
      );
      const startCandle = nextSnapshot.candles[nextSnapshot.startIndex];
      let session = createTradeReplaySession({
        timeframe: nextSnapshot.timeframe,
        baseCandles,
        startCandleTimeSec: startCandle.time,
        endTimeMs: nextSnapshot.endTimeMs,
      });
      setDataMode('aggregate-trade');
      dataModeRef.current = 'aggregate-trade';
      setStatus('loading');
      statusRef.current = 'loading';
      setError('Loading historical trades…');
      session = await loadTradeChunk(generation, session);
      if (generation !== sessionGenRef.current) {
        return;
      }
      beginSession(nextSnapshot, interval, 'aggregate-trade');
      statusRef.current = 'paused';
      setStatus('paused');
      setError(null);
      publishTradeSession(session, 'reset');
    },
    [
      beginSession,
      loadTradeChunk,
      publishTradeSession,
      setDataMode,
      setError,
      setStatus,
    ],
  );

  const startReplaySelection = useCallback(() => {
    clearTimer();
    cancelTradeRequests();
    sessionGenRef.current += 1;
    tradeSessionRef.current = null;
    setTradeVisibleCandles(null);
    setLiveUpdatesPaused(true);
    restoreLiveDataset('reset');
    enterSelecting(timeframe);
  }, [
    cancelTradeRequests,
    clearTimer,
    enterSelecting,
    restoreLiveDataset,
    setLiveUpdatesPaused,
    timeframe,
  ]);

  const cancelSelection = useCallback(() => {
    clearTimer();
    cancelTradeRequests();
    sessionGenRef.current += 1;
    tradeSessionRef.current = null;
    setTradeVisibleCandles(null);
    reset();
    setLiveUpdatesPaused(false);
  }, [
    cancelTradeRequests,
    clearTimer,
    reset,
    setLiveUpdatesPaused,
  ]);

  const confirmCandidate = useCallback(
    (explicitTime?: number) => {
      const time = explicitTime ?? useReplayStore.getState().candidateTime;
      if (time == null) {
        setError('Select a historical candle first.');
        return;
      }
      setCandidateTime(time);

      const liveCandles = getLiveCandles();
      const historical = prepareHistoricalCandles(liveCandles);
      if (historical.length === 0) {
        setError('No historical candles available for Replay.');
        return;
      }

      setLoading();
      const nextSnapshot = createReplaySnapshot(liveCandles, timeframe, time);
      if (!nextSnapshot) {
        setError(
          'Selected candle is not available in the closed historical dataset.',
        );
        useReplayStore.setState({ status: 'selecting' });
        statusRef.current = 'selecting';
        return;
      }

      if (!hasPlaybackHeadroom(nextSnapshot)) {
        setError(
          'Choose an earlier candle — no future records after the latest completed bar.',
        );
        useReplayStore.setState({ status: 'selecting' });
        statusRef.current = 'selecting';
        return;
      }

      const requestedInterval = useReplayStore.getState().intervalId;
      const interval = requestedInterval;
      const generation = ++sessionGenRef.current;
      clearTimer();
      cancelTradeRequests();
      setLiveUpdatesPaused(true);
      setIntervalId(interval);
      intervalIdRef.current = interval;
      snapshotRef.current = nextSnapshot;

      if (requiresAggregateTradeMode(timeframe, interval)) {
        void startTradeSession(generation, nextSnapshot, interval);
        return;
      }

      tradeSessionRef.current = null;
      setTradeVisibleCandles(null);
      setDataMode('candle');
      dataModeRef.current = 'candle';
      beginSession(nextSnapshot, interval, 'candle');
      statusRef.current = 'paused';
      positionRef.current = initialPosition(nextSnapshot);
      replaceVisibleDataset(
        visibleCandlesFromPosition(nextSnapshot, initialPosition(nextSnapshot)),
        'reset',
      );
    },
    [
      beginSession,
      cancelTradeRequests,
      clearTimer,
      getLiveCandles,
      replaceVisibleDataset,
      setCandidateTime,
      setDataMode,
      setError,
      setIntervalId,
      setLiveUpdatesPaused,
      setLoading,
      startTradeSession,
      timeframe,
    ],
  );

  const onChartCandleSelected = useCallback(
    (candle: Candle | null) => {
      if (statusRef.current !== 'selecting') {
        return;
      }
      if (!candle) {
        setCandidateTime(null);
        return;
      }
      const historical = prepareHistoricalCandles(getLiveCandles());
      const exists = historical.some((item) => item.time === candle.time);
      if (!exists) {
        setError(
          'Select a fully closed historical candle (the live forming bar cannot start Replay).',
        );
        return;
      }
      setError(null);
      confirmCandidate(candle.time);
    },
    [confirmCandidate, getLiveCandles, setCandidateTime, setError],
  );

  const play = useCallback(() => {
    if (dataModeRef.current === 'aggregate-trade') {
      const session = tradeSessionRef.current;
      if (!session) {
        return;
      }
      if (session.reachedEnd && session.cursor >= session.trades.length) {
        statusRef.current = 'completed';
        setStatus('completed');
        return;
      }
      statusRef.current = 'playing';
      setStatus('playing');
      scheduleNextTick();
      return;
    }

    const activeSnapshot = snapshotRef.current;
    if (!activeSnapshot) {
      return;
    }
    if (!hasRemaining(positionRef.current, activeSnapshot.candles.length)) {
      statusRef.current = 'completed';
      setStatus('completed');
      return;
    }
    statusRef.current = 'playing';
    setStatus('playing');
    scheduleNextTick();
  }, [scheduleNextTick, setStatus]);

  const pause = useCallback(() => {
    clearTimer();
    if (statusRef.current === 'playing' || statusRef.current === 'loading') {
      statusRef.current = 'paused';
      setStatus('paused');
    }
  }, [clearTimer, setStatus]);

  const togglePlayPause = useCallback(() => {
    if (statusRef.current === 'playing') {
      pause();
      return;
    }
    if (statusRef.current === 'paused' || statusRef.current === 'completed') {
      if (statusRef.current === 'completed') {
        if (dataModeRef.current === 'aggregate-trade' && snapshotRef.current) {
          const snap = snapshotRef.current;
          const generation = ++sessionGenRef.current;
          clearTimer();
          void startTradeSession(generation, snap, intervalIdRef.current).then(
            () => {
              if (sessionGenRef.current === generation) {
                statusRef.current = 'playing';
                setStatus('playing');
                scheduleNextTick();
              }
            },
          );
          return;
        }
        if (snapshotRef.current) {
          const restart = initialPosition(snapshotRef.current);
          publishCandlePosition(restart, 'reset');
          statusRef.current = 'playing';
          setStatus('playing');
          scheduleNextTick();
          return;
        }
      }
      play();
    }
  }, [
    clearTimer,
    pause,
    play,
    publishCandlePosition,
    scheduleNextTick,
    setStatus,
    startTradeSession,
  ]);

  const step = useCallback(() => {
    clearTimer();
    statusRef.current = 'paused';
    setStatus('paused');
    const generation = sessionGenRef.current;

    if (dataModeRef.current === 'aggregate-trade') {
      void advanceTradeOnce(generation, 'follow');
      return;
    }

    const activeSnapshot = snapshotRef.current;
    if (!activeSnapshot) {
      return;
    }
    const stepSize =
      getCandleStepSize(activeSnapshot.timeframe, intervalIdRef.current) ?? 1;
    const next = stepForward(
      positionRef.current,
      activeSnapshot.candles.length,
      stepSize,
    );
    publishCandlePosition(next, 'follow');
  }, [advanceTradeOnce, clearTimer, publishCandlePosition, setStatus]);

  const skip = useCallback(() => {
    clearTimer();
    statusRef.current = 'paused';
    setStatus('paused');
    const generation = sessionGenRef.current;

    if (dataModeRef.current === 'aggregate-trade') {
      void (async () => {
        let session = await ensureTradeBuffer(generation);
        if (!session || generation !== sessionGenRef.current) {
          return;
        }
        session = skipToNextCandleBoundary(session);
        // Keep loading until skip can process if buffer empty.
        while (
          session.cursor >= session.trades.length &&
          !session.reachedEnd &&
          generation === sessionGenRef.current
        ) {
          session = (await loadTradeChunk(generation, session)) ?? session;
          session = skipToNextCandleBoundary(session);
        }
        if (generation === sessionGenRef.current) {
          publishTradeSession(session, 'follow');
        }
      })();
      return;
    }

    const activeSnapshot = snapshotRef.current;
    if (!activeSnapshot) {
      return;
    }
    // Documented decision: skip advances one chart candle in candle mode.
    const next = skipForward(
      positionRef.current,
      activeSnapshot.candles.length,
      1,
    );
    publishCandlePosition(next, 'follow');
  }, [
    clearTimer,
    ensureTradeBuffer,
    loadTradeChunk,
    publishCandlePosition,
    publishTradeSession,
    setStatus,
  ]);

  const changeSpeed = useCallback(
    (nextSpeed: ReplaySpeed) => {
      setSpeed(nextSpeed);
      speedRef.current = nextSpeed;
      if (statusRef.current === 'playing') {
        scheduleNextTick();
      }
    },
    [scheduleNextTick, setSpeed],
  );

  const changeInterval = useCallback(
    (nextInterval: ReplayIntervalId) => {
      setError(null);
      setIntervalId(nextInterval);
      intervalIdRef.current = nextInterval;
      const snap = snapshotRef.current;
      if (!snap) {
        return;
      }

      const wantsTrade = requiresAggregateTradeMode(timeframe, nextInterval);
      if (wantsTrade && dataModeRef.current !== 'aggregate-trade') {
        const generation = ++sessionGenRef.current;
        clearTimer();
        void startTradeSession(generation, snap, nextInterval);
        return;
      }
      if (!wantsTrade && dataModeRef.current === 'aggregate-trade') {
        // Switch back to candle mode at the nearest revealed candle count.
        clearTimer();
        cancelTradeRequests();
        tradeSessionRef.current = null;
        setTradeVisibleCandles(null);
        setDataMode('candle');
        dataModeRef.current = 'candle';
        const approx = Math.min(
          Math.max(positionRef.current, initialPosition(snap)),
          snap.candles.length,
        );
        setPosition(approx);
        positionRef.current = approx;
        replaceVisibleDataset(
          visibleCandlesFromPosition(snap, approx),
          'reset',
        );
        statusRef.current = 'paused';
        setStatus('paused');
        return;
      }

      if (statusRef.current === 'playing') {
        scheduleNextTick();
      }
    },
    [
      cancelTradeRequests,
      clearTimer,
      replaceVisibleDataset,
      scheduleNextTick,
      setDataMode,
      setError,
      setIntervalId,
      setPosition,
      setStatus,
      startTradeSession,
      timeframe,
    ],
  );

  const reselectStart = useCallback(() => {
    clearTimer();
    cancelTradeRequests();
    sessionGenRef.current += 1;
    tradeSessionRef.current = null;
    setTradeVisibleCandles(null);
    restoreLiveDataset('reset');
    setLiveUpdatesPaused(true);
    enterSelecting(timeframe);
    statusRef.current = 'selecting';
  }, [
    cancelTradeRequests,
    clearTimer,
    enterSelecting,
    restoreLiveDataset,
    setLiveUpdatesPaused,
    timeframe,
  ]);

  const exitReplay = useCallback(() => {
    clearTimer();
    cancelTradeRequests();
    sessionGenRef.current += 1;
    tradeSessionRef.current = null;
    setTradeVisibleCandles(null);
    reset();
    statusRef.current = 'inactive';
    snapshotRef.current = null;
    positionRef.current = 0;
    dataModeRef.current = 'candle';
    setLiveUpdatesPaused(false);
  }, [cancelTradeRequests, clearTimer, reset, setLiveUpdatesPaused]);

  useEffect(() => {
    const onAppState = (next: AppStateStatus) => {
      if (next.match(/inactive|background/) && statusRef.current === 'playing') {
        clearTimer();
        statusRef.current = 'paused';
        setStatus('paused');
      }
    };
    const sub = AppState.addEventListener('change', onAppState);
    return () => {
      sub.remove();
    };
  }, [clearTimer, setStatus]);

  useEffect(
    () => () => {
      clearTimer();
      cancelTradeRequests();
      sessionGenRef.current += 1;
    },
    [cancelTradeRequests, clearTimer],
  );

  const active = isReplayActive(status);
  const progress =
    dataMode === 'aggregate-trade'
      ? {
          current: tradeProcessed,
          total: Math.max(tradeLoaded, tradeProcessed),
          totalIsLoadedOnly: true as const,
        }
      : snapshot
        ? { ...getProgress(position, snapshot.candles.length), totalIsLoadedOnly: false }
        : { current: 0, total: 0, totalIsLoadedOnly: false };

  const visibleCandles =
    dataMode === 'aggregate-trade'
      ? tradeVisibleCandles
      : snapshot
        ? visibleCandlesFromPosition(snapshot, position)
        : null;

  const currentCandle =
    visibleCandles && visibleCandles.length > 0
      ? visibleCandles[visibleCandles.length - 1]
      : null;

  const canAdvance =
    dataMode === 'aggregate-trade'
      ? !(
          tradeSessionRef.current?.reachedEnd &&
          (tradeSessionRef.current?.cursor ?? 0) >=
            (tradeSessionRef.current?.trades.length ?? 0)
        ) && status !== 'completed'
      : snapshot
        ? hasRemaining(position, snapshot.candles.length)
        : false;

  return {
    status,
    active,
    speed,
    intervalId,
    dataMode,
    toolbarVisible,
    candidateTime,
    snapshot,
    position,
    progress,
    error,
    visibleCandles,
    currentCandle,
    canAdvance,
    startReplaySelection,
    cancelSelection,
    confirmCandidate,
    onChartCandleSelected,
    togglePlayPause,
    pause,
    step,
    skip,
    changeSpeed,
    changeInterval,
    reselectStart,
    exitReplay,
    setToolbarVisible,
  };
}

export type { ReplayDataMode };
