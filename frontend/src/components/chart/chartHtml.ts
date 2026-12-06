import { colors } from '../../constants/theme';
import { LIGHTWEIGHT_CHARTS_JS } from '../../chart/bundled/lightweightChartsSource';

/**
 * Builds a self-contained HTML document with locally inlined Lightweight Charts.
 * No remote CDN requests are made.
 */
export function buildChartHtml(): string {
  const bridgeScript = `
(function () {
  var LightweightCharts = window.LightweightCharts;
  var chart = null;
  var candleSeries = null;
  var volumeSeries = null;
  var markersApi = null;
  var candleByTime = {};
  var readySent = false;
  var selectionMarker = null;
  var signalMarkers = [];
  var overlayRoot = null;

  function ensureOverlayRoot() {
    if (overlayRoot) {
      return overlayRoot;
    }
    var wrap = document.getElementById('chart-wrap');
    overlayRoot = document.createElement('div');
    overlayRoot.id = 'signal-overlays';
    overlayRoot.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:5;';
    wrap.appendChild(overlayRoot);
    return overlayRoot;
  }

  function renderSelectionMarkers() {
    if (!markersApi) {
      return;
    }
    markersApi.setMarkers(selectionMarker ? [selectionMarker] : []);
  }

  function renderSignalOverlays() {
    var root = ensureOverlayRoot();
    root.innerHTML = '';
    if (!chart || !candleSeries || !signalMarkers.length) {
      return;
    }
    for (var i = 0; i < signalMarkers.length; i += 1) {
      var marker = signalMarkers[i];
      var x = chart.timeScale().timeToCoordinate(marker.time);
      var y = candleSeries.priceToCoordinate(marker.price);
      if (x == null || y == null) {
        continue;
      }
      var isBuy = marker.side === 'buy';
      var el = document.createElement('div');
      el.className = isBuy ? 'signal-callout buy' : 'signal-callout sell';
      el.textContent = marker.text || (isBuy ? 'BUY' : 'SELL');
      // BUY sits below the candle; SELL above.
      var top = isBuy ? y + 8 : y - 28;
      el.style.left = Math.round(x) + 'px';
      el.style.top = Math.round(top) + 'px';
      root.appendChild(el);
    }
  }

  function renderMarkers() {
    renderSelectionMarkers();
    renderSignalOverlays();
  }

  function post(message) {
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      window.ReactNativeWebView.postMessage(JSON.stringify(message));
    }
  }

  function toCandleData(candles) {
    return candles.map(function (c) {
      return {
        time: c.time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close
      };
    });
  }

  function toVolumeData(candles) {
    return candles.map(function (c) {
      return {
        time: c.time,
        value: c.volume,
        color: c.close >= c.open ? '${colors.candleBullish}66' : '${colors.candleBearish}66'
      };
    });
  }

  function indexCandles(candles) {
    candleByTime = {};
    for (var i = 0; i < candles.length; i += 1) {
      candleByTime[candles[i].time] = candles[i];
    }
  }

  function resolveCandle(time) {
    if (time == null) {
      return null;
    }
    return candleByTime[time] || null;
  }

  var lastRangeChangeAt = 0;
  var applyingRange = false;
  var userDetached = false;
  var TARGET_BARS = 48;
  var RIGHT_PAD = 4;

  function applyDataView(view, barCount) {
    if (!chart || barCount <= 0) {
      return;
    }
    var mode = view || 'preserve';
    if (mode === 'preserve') {
      return;
    }

    var ts = chart.timeScale();
    applyingRange = true;
    try {
      if (mode === 'reset') {
        userDetached = false;
        var windowBars = Math.min(TARGET_BARS, barCount);
        ts.setVisibleLogicalRange({
          from: barCount - windowBars,
          to: barCount - 1 + RIGHT_PAD
        });
        return;
      }

      // follow: only auto-scroll when the user has not detached historically
      if (userDetached) {
        return;
      }
      var logical = ts.getVisibleLogicalRange();
      if (!logical) {
        var fallbackBars = Math.min(TARGET_BARS, barCount);
        ts.setVisibleLogicalRange({
          from: barCount - fallbackBars,
          to: barCount - 1 + RIGHT_PAD
        });
        return;
      }
      var width = Math.max(logical.to - logical.from, 8);
      var latest = barCount - 1;
      if (logical.to < latest + 1) {
        ts.setVisibleLogicalRange({
          from: latest + RIGHT_PAD - width,
          to: latest + RIGHT_PAD
        });
      }
    } finally {
      applyingRange = false;
    }
  }

  function ensureChart() {
    if (chart) {
      return;
    }
    var container = document.getElementById('chart');
    chart = LightweightCharts.createChart(container, {
      width: container.clientWidth,
      height: container.clientHeight,
      layout: {
        background: { color: '${colors.backgroundMain}' },
        textColor: '${colors.textSecondary}',
        fontSize: 11,
        attributionLogo: false
      },
      grid: {
        vertLines: { color: '${colors.chartGrid}', style: 0 },
        horzLines: { color: '${colors.chartGrid}', style: 0 }
      },
      crosshair: {
        mode: LightweightCharts.CrosshairMode.Normal,
        vertLine: {
          color: '${colors.textSecondary}',
          width: 1,
          style: 3,
          labelBackgroundColor: '${colors.backgroundSecondary}'
        },
        horzLine: {
          color: '${colors.textSecondary}',
          width: 1,
          style: 3,
          labelBackgroundColor: '${colors.backgroundSecondary}'
        }
      },
      rightPriceScale: {
        borderColor: '${colors.border}',
        scaleMargins: { top: 0.08, bottom: 0.22 }
      },
      timeScale: {
        borderColor: '${colors.border}',
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 4,
        barSpacing: 7,
        minBarSpacing: 3
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false
      },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true
      }
    });

    candleSeries = chart.addSeries(LightweightCharts.CandlestickSeries, {
      upColor: '${colors.candleBullish}',
      downColor: '${colors.candleBearish}',
      borderVisible: false,
      wickUpColor: '${colors.candleBullish}',
      wickDownColor: '${colors.candleBearish}',
      priceLineVisible: true,
      lastValueVisible: true
    });

    volumeSeries = chart.addSeries(LightweightCharts.HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
      lastValueVisible: false,
      priceLineVisible: false
    });

    if (LightweightCharts.createSeriesMarkers) {
      markersApi = LightweightCharts.createSeriesMarkers(candleSeries, []);
    }

    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 }
    });

    chart.subscribeCrosshairMove(function (param) {
      if (!param || param.time == null) {
        post({ type: 'crosshairMove', time: null, candle: null });
        return;
      }
      var time = typeof param.time === 'number' ? param.time : null;
      post({
        type: 'crosshairMove',
        time: time,
        candle: resolveCandle(time)
      });
    });

    chart.subscribeClick(function (param) {
      // Ignore clicks that arrive while the user is still scrolling/zooming.
      if (Date.now() - lastRangeChangeAt < 280) {
        return;
      }
      if (!param || param.time == null) {
        post({ type: 'candleSelect', time: null, candle: null });
        return;
      }
      var time = typeof param.time === 'number' ? param.time : null;
      post({
        type: 'candleSelect',
        time: time,
        candle: resolveCandle(time)
      });
    });

    chart.timeScale().subscribeVisibleLogicalRangeChange(function () {
      renderSignalOverlays();
      if (applyingRange) {
        return;
      }
      lastRangeChangeAt = Date.now();
      var logical = chart.timeScale().getVisibleLogicalRange();
      if (!logical) {
        return;
      }
      // Treat a leftward scroll away from the tip as user detachment.
      var bars = Object.keys(candleByTime).length;
      if (bars > 0 && logical.to < bars - 1) {
        userDetached = true;
      }
    });

    window.addEventListener('resize', function () {
      if (!chart) {
        return;
      }
      var el = document.getElementById('chart');
      chart.applyOptions({ width: el.clientWidth, height: el.clientHeight });
    });
  }

  function handleMessage(message) {
    try {
      ensureChart();
      if (!message || !message.type) {
        return;
      }

      if (message.type === 'setData') {
        var candles = Array.isArray(message.candles) ? message.candles : [];
        indexCandles(candles);
        candleSeries.setData(toCandleData(candles));
        volumeSeries.setData(toVolumeData(candles));
        applyDataView(message.view, candles.length);
        return;
      }

      if (message.type === 'updateCandle' && message.candle) {
        candleByTime[message.candle.time] = message.candle;
        candleSeries.update({
          time: message.candle.time,
          open: message.candle.open,
          high: message.candle.high,
          low: message.candle.low,
          close: message.candle.close
        });
        volumeSeries.update({
          time: message.candle.time,
          value: message.candle.volume,
          color: message.candle.close >= message.candle.open
            ? '${colors.candleBullish}66'
            : '${colors.candleBearish}66'
        });
        return;
      }

      if (message.type === 'appendCandle' && message.candle) {
        candleByTime[message.candle.time] = message.candle;
        candleSeries.update({
          time: message.candle.time,
          open: message.candle.open,
          high: message.candle.high,
          low: message.candle.low,
          close: message.candle.close
        });
        volumeSeries.update({
          time: message.candle.time,
          value: message.candle.volume,
          color: message.candle.close >= message.candle.open
            ? '${colors.candleBullish}66'
            : '${colors.candleBearish}66'
        });
        return;
      }

      if (message.type === 'reset') {
        candleByTime = {};
        candleSeries.setData([]);
        volumeSeries.setData([]);
        selectionMarker = null;
        signalMarkers = [];
        renderMarkers();
        return;
      }

      if (message.type === 'setSelectionMarker') {
        if (message.time == null) {
          selectionMarker = null;
        } else {
          selectionMarker = {
            time: message.time,
            position: 'aboveBar',
            color: '${colors.accentGreen}',
            shape: 'arrowDown',
            text: 'Start'
          };
        }
        renderMarkers();
        return;
      }

      if (message.type === 'setSignalMarkers') {
        var incoming = Array.isArray(message.markers) ? message.markers : [];
        signalMarkers = incoming.map(function (marker) {
          var candle = candleByTime[marker.time];
          var fallbackPrice = candle
            ? marker.side === 'buy'
              ? candle.low
              : candle.high
            : marker.price;
          return {
            time: marker.time,
            side: marker.side,
            text: marker.text || (marker.side === 'buy' ? 'BUY' : 'SELL'),
            price:
              typeof marker.price === 'number'
                ? marker.price
                : typeof fallbackPrice === 'number'
                  ? fallbackPrice
                  : 0
          };
        });
        renderMarkers();
        return;
      }

      if (message.type === 'resize') {
        chart.applyOptions({
          width: message.width || document.getElementById('chart').clientWidth,
          height: message.height || document.getElementById('chart').clientHeight
        });
      }
    } catch (error) {
      post({
        type: 'error',
        message: error && error.message ? error.message : 'Chart bridge error'
      });
    }
  }

  window.__GAINZALGO_CHART__ = {
    handleMessage: handleMessage
  };

  function onNativeMessage(event) {
    try {
      var data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
      handleMessage(data);
    } catch (error) {
      post({
        type: 'error',
        message: error && error.message ? error.message : 'Invalid chart message'
      });
    }
  }

  document.addEventListener('message', onNativeMessage);
  window.addEventListener('message', onNativeMessage);

  try {
    ensureChart();
    if (!readySent) {
      readySent = true;
      post({ type: 'ready' });
    }
  } catch (error) {
    post({
      type: 'error',
      message: error && error.message ? error.message : 'Failed to create chart'
    });
  }
})();
`;

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"
    />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        background: ${colors.backgroundMain};
        overflow: hidden;
        touch-action: none;
      }
      #chart-wrap {
        position: relative;
        width: 100%;
        height: 100%;
      }
      #chart {
        width: 100%;
        height: 100%;
      }
      .chart-watermark {
        position: absolute;
        left: 10px;
        bottom: 28px;
        z-index: 2;
        pointer-events: none;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        font-size: 18px;
        font-weight: 700;
        letter-spacing: 0.3px;
        color: rgba(255, 255, 255, 0.08);
      }
      .signal-callout {
        position: absolute;
        transform: translateX(-50%);
        padding: 2px 7px;
        border-radius: 4px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 0.4px;
        line-height: 14px;
        white-space: nowrap;
        box-shadow: 0 1px 2px rgba(0,0,0,0.35);
      }
      .signal-callout.buy {
        background: ${colors.signalBuy};
        color: #000000;
      }
      .signal-callout.buy::before {
        content: '';
        position: absolute;
        left: 50%;
        top: -5px;
        transform: translateX(-50%);
        border-left: 5px solid transparent;
        border-right: 5px solid transparent;
        border-bottom: 5px solid ${colors.signalBuy};
      }
      .signal-callout.sell {
        background: ${colors.signalSell};
        color: #FFFFFF;
      }
      .signal-callout.sell::before {
        content: '';
        position: absolute;
        left: 50%;
        bottom: -5px;
        transform: translateX(-50%);
        border-left: 5px solid transparent;
        border-right: 5px solid transparent;
        border-top: 5px solid ${colors.signalSell};
      }
    </style>
  </head>
  <body>
    <div id="chart-wrap">
      <div id="chart"></div>
      <div class="chart-watermark" aria-hidden="true">GainzAlgo</div>
    </div>
    <script>${LIGHTWEIGHT_CHARTS_JS}</script>
    <script>${bridgeScript}</script>
  </body>
</html>`;
}
