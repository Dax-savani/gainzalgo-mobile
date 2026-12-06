import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlertEventNotice } from '../components/alerts/AlertEventNotice';
import { AlertsPanel } from '../components/alerts/AlertsPanel';
import { ChartHeader } from '../components/chart/ChartHeader';
import { ChartStatusLine } from '../components/chart/ChartStatusLine';
import { IndicatorToolbar } from '../components/chart/IndicatorToolbar';
import { TimeframeSelector } from '../components/chart/TimeframeSelector';
import { TradingChart } from '../components/chart/TradingChart';
import { ChartActionBar } from '../components/common/ChartActionBar';
import { ReplaySelectionBanner } from '../components/replay/ReplaySelectionBanner';
import { ReplayToolbar } from '../components/replay/ReplayToolbar';
import { colors, spacing, typography } from '../constants/theme';
import { useAlertEvaluation } from '../hooks/useAlertEvaluation';
import { useAlerts } from '../hooks/useAlerts';
import { useMarketData } from '../hooks/useMarketData';
import { useReplayController } from '../hooks/useReplayController';
import { useAppStore } from '../store/useAppStore';
import { toAlertTimeframe } from '../types/alerts';
import type { ChartTimeframe, MarketUiStatus, TradingChartHandle } from '../types/chart';
import type { Candle } from '../types/market';
import { getCandleStats } from '../utils/candleStats';

export function ChartScreen() {
  const insets = useSafeAreaInsets();
  const selectedTimeframe = useAppStore((state) => state.selectedTimeframe);
  const setSelectedTimeframe = useAppStore((state) => state.setSelectedTimeframe);

  const {
    candles,
    latestCandle,
    uiStatus,
    error,
    retry,
    bindChartHandle,
    getLiveCandles,
    setLiveUpdatesPaused,
    replaceVisibleDataset,
    restoreLiveDataset,
  } = useMarketData(selectedTimeframe);

  const replay = useReplayController({
    timeframe: selectedTimeframe,
    getLiveCandles,
    setLiveUpdatesPaused,
    replaceVisibleDataset,
    restoreLiveDataset,
  });

  const alerts = useAlerts(toAlertTimeframe(selectedTimeframe));
  const { markers } = useAlertEvaluation({
    candles,
    timeframe: selectedTimeframe,
    isReplay: replay.active,
  });

  const [inspectedCandle, setInspectedCandle] = useState<Candle | null>(null);
  const [showTimeframes, setShowTimeframes] = useState<boolean>(true);
  const [chartHandle, setChartHandle] = useState<TradingChartHandle | null>(null);
  const inReplay = replay.active;
  const displayCandles =
    inReplay && replay.visibleCandles != null ? replay.visibleCandles : candles;
  const displayLatest =
    inReplay && replay.currentCandle != null ? replay.currentCandle : latestCandle;
  const displayStatus: MarketUiStatus = inReplay ? 'replay' : uiStatus;

  // Authoritative Replay OHLC: latest revealed candle unless user inspects another.
  const activeCandle = inspectedCandle ?? displayLatest;

  const statsSeries = useMemo(
    () => mergeLatestIntoSeries(displayCandles, displayLatest),
    [displayCandles, displayLatest],
  );

  const stats = useMemo(() => {
    if (!activeCandle) {
      return null;
    }
    const previousClose =
      inspectedCandle != null
        ? findPreviousClose(statsSeries, inspectedCandle.time)
        : findPreviousCloseForLatest(statsSeries, activeCandle);
    return getCandleStats(activeCandle, previousClose);
  }, [activeCandle, inspectedCandle, statsSeries]);

  useEffect(() => {
    // Clear stale crosshair OHLC on every Replay status / position / mode change.
    setInspectedCandle(null);
  }, [
    replay.status,
    replay.position,
    replay.progress.current,
    replay.dataMode,
  ]);

  useEffect(() => {
    if (!chartHandle) {
      return;
    }
    if (replay.status === 'selecting' && replay.candidateTime != null) {
      chartHandle.setSelectionMarker(replay.candidateTime);
      return;
    }
    chartHandle.setSelectionMarker(null);
  }, [chartHandle, replay.candidateTime, replay.status]);

  useEffect(() => {
    if (!chartHandle) {
      return;
    }
    const latestVisibleTime =
      displayCandles.length > 0
        ? displayCandles[displayCandles.length - 1].time
        : null;
    const visibleMarkers =
      inReplay && latestVisibleTime != null
        ? markers.filter((marker) => marker.time <= latestVisibleTime)
        : markers;
    chartHandle.setSignalMarkers(visibleMarkers);
  }, [chartHandle, displayCandles, inReplay, markers]);

  const handleOpenTimeframes = useCallback(() => {
    if (inReplay) {
      return;
    }
    setShowTimeframes(true);
  }, [inReplay]);

  const handleSelectTimeframe = useCallback(
    (timeframe: ChartTimeframe) => {
      if (inReplay) {
        return;
      }
      if (timeframe === selectedTimeframe) {
        setShowTimeframes(true);
        return;
      }
      setInspectedCandle(null);
      setSelectedTimeframe(timeframe);
      setShowTimeframes(true);
    },
    [inReplay, selectedTimeframe, setSelectedTimeframe],
  );

  const handleCrosshairCandle = useCallback(
    (candle: Candle | null) => {
      if (replay.status === 'selecting') {
        return;
      }
      // Ignore empty crosshair clears during playback so OHLC stays on the tip.
      if (candle == null && inReplay && replay.status === 'playing') {
        return;
      }
      setInspectedCandle(candle);
    },
    [inReplay, replay.status],
  );

  const handleSelectedCandle = useCallback(
    (candle: Candle | null) => {
      if (replay.status === 'selecting') {
        replay.onChartCandleSelected(candle);
        return;
      }
      setInspectedCandle(candle);
    },
    [replay.onChartCandleSelected, replay.status],
  );

  const handleChartHandle = useCallback(
    (handle: TradingChartHandle | null) => {
      setChartHandle(handle);
      bindChartHandle(handle);
    },
    [bindChartHandle],
  );

  const handleStartReplay = useCallback(() => {
    setInspectedCandle(null);
    replay.startReplaySelection();
  }, [replay.startReplaySelection]);

  const handleExitReplay = useCallback(() => {
    setInspectedCandle(null);
    replay.exitReplay();
  }, [replay.exitReplay]);

  const handleReselect = useCallback(() => {
    setInspectedCandle(null);
    replay.reselectStart();
  }, [replay.reselectStart]);

  const handleOpenAlerts = useCallback(() => {
    alerts.openAlerts('this-chart');
  }, [alerts.openAlerts]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ChartHeader
        onOpenTimeframes={handleOpenTimeframes}
        onOpenReplay={handleStartReplay}
        onOpenAlerts={handleOpenAlerts}
        replayDisabled={inReplay}
      />
      <ChartStatusLine
        timeframe={selectedTimeframe}
        stats={stats}
        uiStatus={displayStatus}
        replayMode={inReplay ? replay.dataMode : null}
        inspecting={inspectedCandle != null}
      />
      <IndicatorToolbar onOpenAlerts={handleOpenAlerts} />
      {showTimeframes && !inReplay ? (
        <TimeframeSelector
          selected={selectedTimeframe}
          onSelect={handleSelectTimeframe}
          compact
        />
      ) : null}
      {inReplay ? (
        <Text style={styles.timeframeLock}>TF locked · {selectedTimeframe}</Text>
      ) : null}
      {replay.status === 'selecting' ? (
        <ReplaySelectionBanner
          error={replay.error}
          onCancel={replay.cancelSelection}
        />
      ) : null}
      <View style={styles.chartArea}>
        <TradingChart
          candles={displayCandles}
          timeframe={selectedTimeframe}
          uiStatus={displayStatus}
          errorMessage={inReplay ? replay.error : error}
          onRetry={inReplay ? undefined : retry}
          onCrosshairCandle={handleCrosshairCandle}
          onSelectedCandle={handleSelectedCandle}
          onHandleChange={handleChartHandle}
        />
        {alerts.notice ? (
          <AlertEventNotice
            event={alerts.recentEvents[0] ?? null}
            notice={alerts.notice}
          />
        ) : null}
        {replay.status === 'paused' ||
        replay.status === 'playing' ||
        replay.status === 'completed' ||
        replay.status === 'loading' ||
        replay.status === 'error' ? (
          <ReplayToolbar
            status={replay.status}
            timeframe={selectedTimeframe}
            speed={replay.speed}
            intervalId={replay.intervalId}
            dataMode={replay.dataMode}
            progressCurrent={replay.progress.current}
            progressTotal={replay.progress.total}
            progressLoadedOnly={replay.progress.totalIsLoadedOnly === true}
            toolbarVisible={replay.toolbarVisible}
            canAdvance={replay.canAdvance}
            onReselect={handleReselect}
            onTogglePlayPause={replay.togglePlayPause}
            onStep={replay.step}
            onSkip={replay.skip}
            onChangeSpeed={replay.changeSpeed}
            onChangeInterval={replay.changeInterval}
            onToggleToolbar={() =>
              replay.setToolbarVisible(!replay.toolbarVisible)
            }
            onExit={handleExitReplay}
          />
        ) : null}
      </View>
      <ChartActionBar
        onReplayPress={handleStartReplay}
        onAlertsPress={handleOpenAlerts}
        replayDisabled={inReplay}
        replayActive={inReplay}
        alertsActive={alerts.panelOpen}
      />
      <AlertsPanel alerts={alerts} />
    </View>
  );
}

function mergeLatestIntoSeries(
  candles: Candle[],
  latestCandle: Candle | null,
): Candle[] {
  if (!latestCandle) {
    return candles;
  }
  if (candles.length === 0) {
    return [latestCandle];
  }
  const last = candles[candles.length - 1];
  if (latestCandle.time === last.time) {
    if (latestCandle === last) {
      return candles;
    }
    return [...candles.slice(0, -1), latestCandle];
  }
  if (latestCandle.time > last.time) {
    return [...candles, latestCandle];
  }
  return candles;
}

function findPreviousClose(candles: Candle[], time: number): number | undefined {
  for (let i = 0; i < candles.length; i += 1) {
    if (candles[i].time === time) {
      return i > 0 ? candles[i - 1].close : candles[i].open;
    }
  }
  return undefined;
}

function findPreviousCloseForLatest(
  candles: Candle[],
  latest: Candle,
): number | undefined {
  if (candles.length === 0) {
    return latest.open;
  }
  const last = candles[candles.length - 1];
  if (latest.time === last.time) {
    return candles.length > 1 ? candles[candles.length - 2].close : latest.open;
  }
  if (latest.time > last.time) {
    return last.close;
  }
  return findPreviousClose(candles, latest.time) ?? latest.open;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.backgroundMain,
  },
  chartArea: {
    flex: 1,
    minHeight: 240,
    backgroundColor: colors.backgroundMain,
  },
  timeframeLock: {
    ...typography.caption,
    color: colors.textSecondary,
    paddingHorizontal: spacing.md,
    paddingBottom: 2,
    fontSize: 10,
  },
});
