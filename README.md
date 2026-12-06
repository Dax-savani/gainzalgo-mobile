# GainzAlgo Mobile

Mobile trading chart application built for a technical assessment. It delivers a single-pair live chart experience with historical Replay and configurable alerts, without requiring user login or signup.

## Overview

GainzAlgo Mobile is an Expo (React Native) app focused on three core capabilities:

- A real-time **BTC/USDT** trading chart backed by public Binance market data
- **Replay** of historical candles and aggregate-trade sequences
- **Configurable alerts** with email, Discord, and HTTPS webhook destinations

An optional Node.js email backend handles ownership verification and transactional alert delivery through Brevo.

## Features

- Live BTC/USDT candlestick chart with volume
- Timeframes: 1m, 15m, 1h, 4h, 1D, 1W
- Interactive navigation: pan, zoom, and crosshair OHLC inspection
- Real-time updates over Binance WebSocket streams
- Historical candle Replay with play/pause, step, skip, speeds, and intervals
- Aggregate-trade Replay for sub-candle intervals (not individual raw ticks)
- BUY/SELL markers from a demo EMA 9/21 crossover strategy
- Alerts UI with This chart / All alerts / Destinations tabs
- Destinations: verified email, Discord webhook, generic HTTPS webhook
- Email ownership verification before alert delivery
- No login or signup

## Data Provider

Market data is provided by **Binance Spot** public endpoints. No private Binance API key is required.

| Use | Endpoint |
| --- | --- |
| Historical candles (REST) | `GET https://data-api.binance.vision/api/v3/klines` |
| Aggregate trades (REST) | `GET https://data-api.binance.vision/api/v3/aggTrades` |
| Live klines (WebSocket) | `wss://data-stream.binance.vision/ws/btcusdt@kline_<interval>` |

**Why Binance:** publicly accessible Spot market data, reliable historical klines for Replay, and real-time streaming suitable for a live chart without exchange account credentials.

**Notes:** Candle Replay uses historical klines. Trade Replay uses Binance **aggregate trades** (`aggTrades`), which are not the same as individual raw exchange ticks. Failed live fetches are not silently replaced with fabricated candles.

## Technology Stack

| Technology | Role |
| --- | --- |
| React Native / Expo | Cross-platform mobile client |
| TypeScript | Typed application and backend code |
| Zustand | Client application state |
| TradingView Lightweight Charts v5 | Candlestick chart engine (locally bundled) |
| React Native WebView | Hosts the chart HTML/JS bridge |
| Node.js / Express | Email verification and delivery API |
| PostgreSQL (Neon) | Installations, verification tokens, quotas, delivery dedupe |
| Brevo | Transactional email |
| Render | Hosted email backend |

## Project Structure

```text
gainzalgo-mobile/
├── frontend/                 # Expo React Native app
│   ├── App.tsx
│   ├── app.json
│   ├── eas.json
│   ├── assets/               # Icons, splash, chart license files
│   ├── scripts/              # Chart asset bundling helpers
│   └── src/
│       ├── components/       # Chart, Replay, Alerts UI
│       ├── hooks/
│       ├── services/         # Binance market data, alerts, email client
│       ├── store/
│       └── utils/
├── backend/                  # Express email API (Render root directory)
│   ├── migrations/
│   └── src/
├── PROJECT_REQUIREMENTS.md
├── LICENSE
└── README.md
```

## Getting Started

**Prerequisites:** Node.js 20+, npm, Expo Go on a physical device (or an emulator), and network access to Binance public data endpoints.

```bash
git clone https://github.com/Dax-savani/gainzalgo-mobile.git
cd gainzalgo-mobile/frontend
npm ci
```

Create the mobile environment file:

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

```bash
# macOS / Linux
cp .env.example .env
```

Set the public email API URL in `frontend/.env`:

```bash
EXPO_PUBLIC_EMAIL_API_URL=https://gainzalgo-mobile.onrender.com
```

Start Expo:

```bash
npm start
# or: npx expo start --go --clear
```

Scan the QR code with Expo Go. If the device is not on the same LAN as the development machine (for example mobile data), start with tunnel mode:

```bash
npx expo start --go --tunnel
```

The chart and Replay work without a local backend when `EXPO_PUBLIC_EMAIL_API_URL` points at the deployed service.

## Environment Variables

### Mobile (`frontend/.env`)

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_EMAIL_API_URL` | Public HTTPS origin of the email backend (no trailing slash) |

This is the only mobile environment variable required for email features. Do not place Brevo keys, database URLs, or signing secrets in the Expo app.

Deployed assessment backend (public URL): `https://gainzalgo-mobile.onrender.com`

### Backend (`backend/.env`) — only if you run your own API

Copy `backend/.env.example` and configure at least:

- `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`
- `DATABASE_URL` (PostgreSQL / Neon)
- `PUBLIC_BASE_URL` (public HTTPS origin used in verification links)
- `INSTALLATION_TOKEN_SECRET` (≥ 32 characters)
- `EMAIL_RECIPIENT_MODE` (`allowlist` or `public`)
- `EMAIL_ALLOWED_RECIPIENTS` (required when mode is `allowlist`)

See `backend/.env.example` and `backend/README.md` for rate-limit and quota settings.

## Backend Setup

The assessment can use the existing Render deployment. To run the API locally:

```bash
cd backend
npm ci
cp .env.example .env   # PowerShell: Copy-Item .env.example .env
# edit .env with Brevo, Neon/Postgres, PUBLIC_BASE_URL, and secrets
npm run migrate
npm run dev
```

Health check: `GET /health`

**Integrations:** Brevo sends transactional mail; Neon (PostgreSQL) stores installations, verification state, quotas, and delivery deduplication; Render hosts the Node service with root directory `backend`.

## Android APK Build

An installable Android APK can be produced with EAS (no Expo Go or Metro required on the device):

```bash
cd frontend
eas build --profile preview --platform android
```

Configure `EXPO_PUBLIC_EMAIL_API_URL` in the EAS environment for the `preview` profile so release clients reach the deployed backend. The `preview` profile in `frontend/eas.json` sets Android `buildType` to `apk`.

iOS IPA generation is out of scope for this submission.

## Implementation Approach

- **Frontend / backend split:** the Expo app owns charting, Replay, and alert UX; the Express service owns Brevo credentials and email verification.
- **Market data:** REST klines bootstrap history; WebSocket kline streams drive live updates with reconnect and stale-stream handling.
- **Charting:** TradingView Lightweight Charts is bundled locally and rendered inside a WebView bridge (no CDN dependency at runtime).
- **State:** Zustand stores live/replay/alert draft state; live and Replay series are isolated so background live updates do not mutate the visible Replay chart.
- **Signals:** EMA 9/21 crossovers are evaluated on **completed** candles only, with client-side event deduplication.
- **Alerts:** Discord and webhook secrets stay in SecureStore; non-secret config uses AsyncStorage. Replay and historical bootstrap never send external deliveries.
- **Email:** anonymous installation tokens, hashed single-use verification links, verified-recipient-only sends, fixed server templates, and PostgreSQL-backed rate limits.

## Notes and Limitations

- The chart focuses on a single instrument: **BTC/USDT**.
- The demonstration strategy is **EMA 9/21 crossover**, not the proprietary GainzAlgo V2 Alpha algorithm.
- Automatic alert evaluation runs while the app is active in the **foreground**; closed-app 24/7 monitoring is not included.
- Aggregate-trade Replay is not equivalent to individual raw exchange ticks.
- Email delivery depends on Brevo quotas and backend availability; provider acceptance is not proof of inbox delivery.
- Binance public endpoints may be restricted or unreliable on some networks or regions.

## Testing

Frontend:

```bash
cd frontend
npx tsc --noEmit
npx expo-doctor
npm run bundle:chart
npm test
```

Backend:

```bash
cd backend
npm run typecheck
npm run build
npm test
```

Verified locally against this repository: **59** frontend tests passed, **11** backend tests passed, Expo Doctor **20/20**.

## Attribution

This project uses [TradingView Lightweight Charts](https://www.tradingview.com/) (Apache-2.0). License and NOTICE files are included under `frontend/assets/chart/`. On-chart attribution logo is disabled; an accessible TradingView link is available from the strategy information menu.
