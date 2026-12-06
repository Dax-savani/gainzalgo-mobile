# GainzAlgo Mobile (Technical Assessment)

React Native + Expo demo for Android and iOS, plus a Node email backend.

Official scope: [`PROJECT_REQUIREMENTS.md`](./PROJECT_REQUIREMENTS.md).

## Project structure

```
gainzalgo-mobile/
├── frontend/          # Expo React Native app
├── backend/           # Express + PostgreSQL email API (Render Root Directory)
├── PROJECT_REQUIREMENTS.md
├── README.md
└── LICENSE
```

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
- Backend: Express + PostgreSQL + Brevo

Trial identifiers: `com.gainzalgo.mobile.trial` (Android package / iOS bundle).

## Install and run (frontend)

```bash
cd frontend
npm install
npm start
# or: npx expo start --dev-client
# or: npx expo start --go --clear
```

Public Binance market data does **not** require an API key. See `frontend/.env.example`.

Set `frontend/.env`:

```bash
EXPO_PUBLIC_EMAIL_API_URL=https://your-deployed-backend
```

## Backend

```bash
cd backend
npm install
# configure backend/.env from backend/.env.example
npm run migrate
npm run dev
```

Render deployment uses Root Directory **`backend`** (unchanged by this restructure).

Details: [`backend/README.md`](./backend/README.md).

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
- Soft GainzAlgo watermark retained; on-chart TradingView logo disabled via `attributionLogo: false`
- Accessible TradingView attribution link in the strategy info menu  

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
| Destinations | Email, Discord, HTTPS webhook |

Edits update **draft** state. Saved rules stay active until **Save**. Closing with unsaved changes prompts discard confirmation.

### Strategy

**EMA 9/21** — BUY on fast EMA cross above slow; SELL on cross below. Completed candles only. Payload field `isDemoStrategy: true`. This is **not** GainzAlgo V2 Alpha.

### Destinations

- Discord: HTTPS `discord.com` / `discordapp.com` webhook URL → SecureStore  
- Generic webhook: public HTTPS only (no credentials in URL, no localhost/private hosts)  
- **Send test alert** is explicit user action only  
- Email via Brevo through `backend/`

### Evaluation rules

- Saved rules only; bootstrap/backfill/Replay do not deliver  
- Deduplicated by symbol + timeframe + strategy + side + candle time  
- Foreground evaluation only — closed-app 24/7 monitoring needs a backend worker  

## Security

- Non-sensitive alert config → AsyncStorage  
- Webhook URLs → Expo SecureStore  
- Secrets are not logged, not committed, and not held in Zustand persistence snapshots  
- `.gitignore` covers `.env*`, keystores, provisioning profiles, APK/IPA artifacts, IDE/agent folders  

## Builds (prepared, not executed)

Run EAS from `frontend/` after `eas login` and linking/creating the Expo project:

```bash
cd frontend
# Ensure frontend/.env EXPO_PUBLIC_EMAIL_API_URL is set for the build environment
# (EAS env or eas.json env) so release clients point at the deployed backend.
eas build --profile preview --platform android   # installable APK (client deliverable)
eas build --profile preview --platform ios       # IPA; requires Apple Developer Program + credentials
eas build --profile production --platform android  # AAB (Play Store), not the trial APK
```

`frontend/eas.json` defines `development`, `preview` (Android `apk`), and `production` (Android `app-bundle`). Do not claim an installable IPA without Apple credentials.

## Validation

Frontend:

```bash
cd frontend
npm ci
npm run bundle:chart
npx tsc --noEmit
npx expo-doctor
npm test
```

Backend:

```bash
cd backend
npm ci
npm run typecheck
npm run build
npm test
```

## Email (Brevo backend)

Mobile app (`frontend/`) → `EXPO_PUBLIC_EMAIL_API_URL` → `backend/` (Express + PostgreSQL) → Brevo transactional API.

1. Copy `backend/.env.example` → `backend/.env` and set required secrets.  
2. `cd backend && npm install && npm run migrate && npm run dev`  
3. Set `frontend/.env` `EXPO_PUBLIC_EMAIL_API_URL` to the deployed HTTPS backend URL. Never put Brevo keys in the app.  
4. Backend recipient mode (`EMAIL_RECIPIENT_MODE`):
   - `allowlist` (default) — only `EMAIL_ALLOWED_RECIPIENTS`
   - `public` — any valid email may request verification; PostgreSQL-backed abuse quotas still apply  
5. Alerts → Destinations → enter email → **Send confirmation link** → confirm in browser → **Verified**.  
6. Enable Email on the saved rule and/or **Send test email**.

Alert/test mail is sent only to the verified address for that anonymous installation. Clients cannot set sender, subject, or HTML. Provider acceptance ≠ inbox delivery. Foreground signal evaluation only. See [`backend/README.md`](./backend/README.md).

## Architecture (brief)

- `frontend/src/screens/ChartScreen.tsx` — composition root  
- `frontend/src/services/marketData/` — Binance REST/WS  
- `frontend/src/hooks/useReplayController.ts` — Replay orchestration  
- `frontend/src/services/alerts/` — persistence, evaluation, delivery  
- `backend/` — Brevo email verification + alert delivery  
- `frontend/src/utils/signalEngine.ts` — replaceable EMA engine  
- `frontend/src/components/chart/chartHtml.ts` — LWC + markers + watermark  

## Known limitations

- EMA 9/21 ≠ proprietary V2 Alpha  
- Single-pair demo only  
- Email requires configured backend + Brevo; public mode still subject to free-tier quotas  
- Backend does not independently re-validate EMA crossovers against Binance (payload shape, freshness, verified recipient, quotas, dedupe)  
- No continuous background alert monitoring (foreground-only)  
- Local push notifications not enabled in this Expo Go–friendly build  
- Aggregate-trade Replay ≠ raw ticks  
- Binance endpoints may be region-restricted  
- Pixel parity with gainzalgo.com is approximate on devices not measured against the live site  
- EAS cloud builds require an Expo account / project link; iOS IPA requires Apple Developer signing  
- SDK 58 splash uses the `expo-splash-screen` config plugin (package not installed yet; `frontend/assets/splash-icon.png` is present for Phase 7 wiring)  

## License / attribution

TradingView Lightweight Charts remains Apache-2.0 licensed (`frontend/assets/chart/LIGHTWEIGHT_CHARTS_LICENSE`, `NOTICE`). The on-chart TV logo is disabled; attribution is provided in the strategy information menu. This trial does not claim GainzAlgo production ownership or proprietary signal IP.
