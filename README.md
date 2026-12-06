# GainzAlgo Mobile (Technical Assessment)

React Native + Expo demo for Android and iOS.

Official scope: [`PROJECT_REQUIREMENTS.md`](./PROJECT_REQUIREMENTS.md).

## Scope

1. Single **BTC/USDT** trading chart with real Binance Spot data  
2. Replay mode aligned with gainzalgo.com behavior  
3. Alerts UI aligned with gainzalgo.com (evaluation uses **EMA 9/21**, not proprietary V2 Alpha)

Out of scope: login, payments, broker/trading, multi-pair charts, full Screener.

## Stack

- Expo SDK 58 · React Native 0.88 · TypeScript  
- TradingView Lightweight Charts v5 (locally bundled) · WebView bridge  
- Zustand · AsyncStorage · Expo SecureStore  
- Binance public REST + WebSocket (`data-api` / `data-stream`)

Trial identifiers: `com.gainzalgo.mobile.trial` (Android package / iOS bundle).

## Install and run

```bash
npm install
npm start
# or: npx expo start --dev-client
```

Public Binance market data does **not** require an API key. See `.env.example`.

## Market data

| Item | Value |
| --- | --- |
| Instrument | `BTCUSDT` displayed as `BTC/USDT` |
| Historical | `GET /api/v3/klines` |
| Aggregate trades | `GET /api/v3/aggTrades` |
| Live | `wss://…/ws/btcusdt@kline_<interval>` |

Failed live data is never silently replaced with fabricated candles.

## Chart

- Candles + volume, crosshair OHLC, pinch zoom / pan  
- Timeframes: 1m, 15m, 1h, 4h, 1D, 1W  
- Compact header (Home reference, V2 Alpha badge, overflow, chart type)  
- Indicator toolbar shows **EMA 9/21** with an info sheet disclosing it is not V2 Alpha  
- BUY/SELL callout markers from EMA crossovers  
- Soft GainzAlgo watermark + TradingView attribution preserved  

## Replay

1. Bottom **Replay** or overflow → **Replay**  
2. Banner: *Tap a candle to start replay from there*  
3. Play / pause / step / skip / speed / interval / help / hide / exit  

| Mode | When |
| --- | --- |
| Candle | Interval aligned with chart TF |
| Aggregate-trade | Tick, ms windows, or sub-chart intervals |

Aggregate trades are not raw exchange ticks. Live WebSocket continues in the background but does not mutate the visible Replay series. Replay never sends external alert deliveries.

## Alerts

Open from bottom **Alerts**, overflow **Alerts**, or indicator bell.

| Tab | Purpose |
| --- | --- |
| This chart | Timeframe dropdown, signal side, destination channels |
| All alerts | Single BTC/USDT rule card, Save / Discard |
| Destinations | Email (unverified without backend), Discord, HTTPS webhook |

Edits update **draft** state. Saved rules stay active until **Save**. Closing with unsaved changes prompts discard confirmation.

### Strategy

**EMA 9/21** — BUY on fast EMA cross above slow; SELL on cross below. Completed candles only. Payload field `isDemoStrategy: true`. This is **not** GainzAlgo V2 Alpha.

### Destinations

- Discord: HTTPS `discord.com` / `discordapp.com` webhook URL → SecureStore  
- Generic webhook: public HTTPS only (no credentials in URL, no localhost/private hosts)  
- **Send test alert** is explicit user action only  
- Email confirmation/delivery requires a server-side provider (not included)

### Evaluation rules

- Saved rules only; bootstrap/backfill/Replay do not deliver  
- Deduplicated by symbol + timeframe + strategy + side + candle time  
- Foreground evaluation only — closed-app 24/7 monitoring needs a backend worker  

## Security

- Non-sensitive alert config → AsyncStorage  
- Webhook URLs → Expo SecureStore  
- Secrets are not logged, not committed, and not held in Zustand persistence snapshots  
- `.gitignore` covers `.env*`, keystores, provisioning profiles, APK/IPA artifacts  

## Builds (prepared, not executed)

```bash
# After Expo account / signing setup:
eas build --profile preview --platform android   # APK
eas build --profile preview --platform ios       # requires Apple signing
```

`eas.json` defines `development`, `preview` (Android APK), and `production` profiles. Do not claim an installable IPA without Apple credentials.

## Validation

```bash
npm run bundle:chart
npx tsc --noEmit
npx expo-doctor
npm test
```

## Email (Brevo backend)

Mobile app → `EXPO_PUBLIC_EMAIL_API_URL` → `backend/` (Express + PostgreSQL) → Brevo transactional API.

1. Copy `backend/.env.example` → `backend/.env` and set `BREVO_API_KEY`, `DATABASE_URL`, `PUBLIC_BASE_URL`, `INSTALLATION_TOKEN_SECRET`, `EMAIL_ALLOWED_RECIPIENTS`.
2. `cd backend && npm install && npm run migrate && npm run dev`
3. Set mobile `EXPO_PUBLIC_EMAIL_API_URL` (LAN IP for devices; public HTTPS for release). Never put Brevo keys in the app.
4. Alerts → Destinations → enter allowlisted email → **Send confirmation link** → open inbox → **Confirm email** → app shows **Verified**.
5. Enable Email on the saved rule and/or **Send test email**.

Details: [`backend/README.md`](./backend/README.md). Provider acceptance ≠ inbox delivery. Gmail DKIM/DMARC warnings may block sends. Foreground signal evaluation only.

## Architecture (brief)

- `src/screens/ChartScreen.tsx` — composition root  
- `src/services/marketData/` — Binance REST/WS  
- `src/hooks/useReplayController.ts` — Replay orchestration  
- `src/services/alerts/` — persistence, evaluation, delivery  
- `backend/` — Brevo email verification + alert delivery  
- `src/utils/signalEngine.ts` — replaceable EMA engine  
- `src/components/chart/chartHtml.ts` — LWC + markers + watermark  

## Known limitations

- EMA 9/21 ≠ proprietary V2 Alpha  
- Single-pair demo only  
- Email requires configured backend + Brevo + allowlisted recipients  
- No continuous background alert monitoring  
- Local push notifications not enabled in this Expo Go–friendly build  
- Aggregate-trade Replay ≠ raw ticks  
- Binance endpoints may be region-restricted  
- Pixel parity with gainzalgo.com is approximate on devices not measured against the live site  

## License / attribution

TradingView Lightweight Charts license and attribution logo remain in place. This trial does not claim GainzAlgo production ownership or proprietary signal IP.
