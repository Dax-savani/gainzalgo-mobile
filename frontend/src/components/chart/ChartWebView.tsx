import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  type ComponentType,
  type Ref,
} from 'react';
import { StyleSheet, View } from 'react-native';
import WebViewSource, {
  type WebViewMessageEvent,
  type WebViewProps,
} from 'react-native-webview';

import { colors } from '../../constants/theme';
import type {
  ChartBridgeInboundMessage,
  ChartBridgeOutboundMessage,
  ChartDataViewMode,
  TradingChartHandle,
} from '../../types/chart';
import type { Candle, Timeframe } from '../../types/market';
import {
  parseInboundChartMessage,
  serializeOutboundChartMessage,
} from '../../utils/chartBridge';
import { buildChartHtml } from './chartHtml';

interface ChartWebViewProps {
  candles: Candle[];
  timeframe: Timeframe;
  onReady?: () => void;
  onCrosshairCandle?: (candle: Candle | null) => void;
  onSelectedCandle?: (candle: Candle | null) => void;
  onError?: (message: string) => void;
}

interface WebViewImperativeHandle {
  injectJavaScript: (script: string) => void;
  postMessage: (message: string) => void;
}

/**
 * React 19 + react-native-webview class typings currently collapse props to `never`.
 * Cast through unknown to keep a strongly typed props surface without using `any`.
 */
const NativeWebView = WebViewSource as unknown as ComponentType<
  WebViewProps & { ref?: Ref<WebViewImperativeHandle> }
>;

export const ChartWebView = forwardRef<TradingChartHandle, ChartWebViewProps>(
  function ChartWebView(
    {
      candles,
      timeframe,
      onReady,
      onCrosshairCandle,
      onSelectedCandle,
      onError,
    },
    ref,
  ) {
    const webRef = useRef<WebViewImperativeHandle | null>(null);
    const readyRef = useRef(false);
    const pendingRef = useRef<ChartBridgeOutboundMessage[]>([]);

    // Keep latest values in refs so the WebView onMessage handler stays stable
    // and does not force native prop churn / remounts on every candle update.
    const candlesRef = useRef(candles);
    const timeframeRef = useRef(timeframe);
    const onReadyRef = useRef(onReady);
    const onCrosshairCandleRef = useRef(onCrosshairCandle);
    const onSelectedCandleRef = useRef(onSelectedCandle);
    const onErrorRef = useRef(onError);

    candlesRef.current = candles;
    timeframeRef.current = timeframe;
    onReadyRef.current = onReady;
    onCrosshairCandleRef.current = onCrosshairCandle;
    onSelectedCandleRef.current = onSelectedCandle;
    onErrorRef.current = onError;

    const html = useMemo(() => buildChartHtml(), []);
    const source = useMemo(
      () => ({ html, baseUrl: 'https://localhost/' }),
      [html],
    );

    const sendMessage = useCallback((message: ChartBridgeOutboundMessage) => {
      if (!readyRef.current) {
        pendingRef.current.push(message);
        return;
      }

      const payload = serializeOutboundChartMessage(message);
      webRef.current?.injectJavaScript(`
        (function() {
          try {
            if (window.__GAINZALGO_CHART__ && window.__GAINZALGO_CHART__.handleMessage) {
              window.__GAINZALGO_CHART__.handleMessage(${payload});
            }
          } catch (error) {
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'error',
                message: error && error.message ? error.message : 'inject failed'
              }));
            }
          }
          true;
        })();
      `);
    }, []);

    const flushPending = useCallback(() => {
      const queued = pendingRef.current;
      pendingRef.current = [];
      queued.forEach((message) => sendMessage(message));
    }, [sendMessage]);

    useImperativeHandle(
      ref,
      () => ({
        setData: (nextCandles, view?: ChartDataViewMode) => {
          sendMessage({
            type: 'setData',
            candles: nextCandles,
            timeframe: timeframeRef.current,
            view: view ?? 'reset',
          });
        },
        updateCandle: (candle) => {
          sendMessage({ type: 'updateCandle', candle });
        },
        appendCandle: (candle) => {
          sendMessage({ type: 'appendCandle', candle });
        },
        reset: () => {
          sendMessage({ type: 'reset' });
        },
        setSelectionMarker: (time) => {
          sendMessage({ type: 'setSelectionMarker', time });
        },
        setSignalMarkers: (markers) => {
          sendMessage({ type: 'setSignalMarkers', markers });
        },
      }),
      [sendMessage],
    );

    // Candles are pushed imperatively via TradingChartHandle.setData so Replay
    // can choose reset/follow/preserve without a props-driven fitContent loop.
    useEffect(() => {
      timeframeRef.current = timeframe;
    }, [timeframe]);

    const handleMessage = useCallback(
      (event: WebViewMessageEvent) => {
        const message: ChartBridgeInboundMessage | null = parseInboundChartMessage(
          event.nativeEvent.data,
        );
        if (!message) {
          onErrorRef.current?.('Received invalid chart bridge message.');
          return;
        }

        switch (message.type) {
          case 'ready':
            readyRef.current = true;
            onReadyRef.current?.();
            sendMessage({
              type: 'setData',
              candles: candlesRef.current,
              timeframe: timeframeRef.current,
              view: 'reset',
            });
            flushPending();
            break;
          case 'crosshairMove':
            onCrosshairCandleRef.current?.(message.candle);
            break;
          case 'candleSelect':
            onSelectedCandleRef.current?.(message.candle);
            break;
          case 'error':
            onErrorRef.current?.(message.message);
            break;
          default:
            break;
        }
      },
      [flushPending, sendMessage],
    );

    return (
      <View style={styles.container}>
        <NativeWebView
          ref={webRef}
          originWhitelist={['*']}
          source={source}
          onMessage={handleMessage}
          style={styles.webview}
          containerStyle={styles.webview}
          javaScriptEnabled
          domStorageEnabled
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          setSupportMultipleWindows={false}
          androidLayerType="hardware"
          mixedContentMode="always"
        />
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundMain,
  },
  webview: {
    flex: 1,
    backgroundColor: colors.backgroundMain,
  },
});
