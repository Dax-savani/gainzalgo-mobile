# GainzAlgo Mobile — Confirmed Project Requirements

Last updated: 2026-12-06  
Deadline: December 7, 2026, 10:00 AM EST

This document is the source of truth for demo scope. It supersedes earlier phase notes that implied multi-asset trading, full Screener delivery, authentication, or proprietary GainzAlgo signal reproduction.

## Product goal

Build a **demo** React Native + Expo mobile app for Android and iOS that contains **only**:

1. A single trading chart for **one** trading pair (`BTC/USDT`).
2. Replay mode matching the GainzAlgo website in behavior and design.
3. Alerts matching the GainzAlgo website in behavior and design.

No login or sign-up.

## Explicitly out of scope

Do **not** implement:

- Login, registration, authentication, or user profiles
- Payments or broker integrations
- Portfolio management
- Multiple chart assets / multi-pair live charting
- Full Screener functionality
- Unrelated website features
- Proprietary GainzAlgo V2 Alpha algorithm reproduction
- Silent substitution of fabricated market data when live data fails

Compact visual chrome from the website may be preserved for design accuracy only when it does not imply unsupported product functionality.

## Market data

| Item | Decision |
| --- | --- |
| Provider | Binance public Spot market data only |
| Instrument | `BTCUSDT` displayed as `BTC/USDT` |
| Historical REST | `https://data-api.binance.vision/api/v3/klines` |
| Live WebSocket | `wss://data-stream.binance.vision/ws/btcusdt@kline_<interval>` |
| Auth | None. No exchange account, trading keys, or order execution |

Rules:

- Use real historical candles and real live updates in the final app.
- Demo/fallback data, if ever shown, must be **explicitly labelled**.
- Failed live data must never be silently replaced with fake candles.
- Connectivity must be verified in the development environment and on target devices. Report outages instead of bypassing restrictions.

### Connectivity check (development machine, 2026-12-06)

- REST `GET /api/v3/klines?symbol=BTCUSDT&interval=1m&limit=2` → **HTTP 200**, real candles returned.
- WebSocket `wss://data-stream.binance.vision/ws/btcusdt@kline_1m` → **connected**, live `kline` messages received.

Device-side verification remains a later validation step.

## Chart requirements

- One chart, one pair: BTC/USDT.
- Dark GainzAlgo visual system (colors, spacing, typography, components).
- Historical load + live candle updates from Binance.
- Asset/timeframe UI may exist, but the demo must not present unsupported instruments as live.

## Replay requirements

Match GainzAlgo website behavior/design:

- Start Replay from a selected historical candle
- Touch-based starting-point selection
- Play / pause
- Step forward
- Skip forward (verified or documented behavior)
- Progress counter
- Hide / show toolbar
- Exit Replay and restore the live chart

Playback speeds: `0.1x`, `0.2x`, `0.3x`, `0.5x`, `1x`, `2x`, `3x`, `5x`, `7x`, `10x`

Replay intervals: `150ms`, `350ms`, `650ms`, `1 tick`, `1m`, `2m`, `3m`, `5m`, `10m`, `15m`, `30m`, `45m`, `1h`, `2h`, `3h`, `4h`, `1D`

State rules:

- Keep live and replay state separate.
- Live WebSocket messages must not mutate the visible replay chart.
- Future candles must not appear before the replay cursor.

Tick-level honesty:

- True tick playback needs historical trade-level data.
- Do **not** pretend OHLC candles contain actual historical ticks.
- Document unsupported intervals and any approximations.

## Alerts requirements

Reproduce three tabs:

### 1. This chart

- Current instrument (BTC/USDT)
- Timeframe dropdown
- Signal filters: Buy and Sell, Buy, Sell
- Send-to configuration
- Set up where alerts go
- Manage alerts

### 2. All alerts

- Instrument search and cards
- Timeframe, strategy, signal side
- Email, Discord, webhook options
- Remove / Save
- Instrument count with **20-instrument limit**
- Unsaved-changes warning with Discard / Keep editing

The All alerts multi-instrument UI may be retained for design parity, but the demo’s supported instrument must be clearly identified. Do not pretend unsupported instruments are monitored.

### 3. Destinations

- Email confirmation / change alert email UI
- Discord webhook
- Generic webhook with URL validation
- Add / remove destination controls

Alert honesty rules:

- Any signal strategy used for demonstration must be labelled as a **demo strategy**.
- Do not claim authentic V2 Alpha signals.
- Do not claim email/webhook delivery unless delivery actually succeeds.
- Background delivery likely needs a backend + client API access; document this limitation.
- Never store webhook secrets in AsyncStorage or commit them to the repository.

## Design system

| Token | Value |
| --- | --- |
| Background | `#0C0C0E` |
| Panel background | `#0C0C0C` |
| Secondary background | `#151515` |
| Border | `#292930` |
| Primary text | `#FFFFFF` |
| Secondary text | `#89909C` |
| Accent green | `#54EF35` |
| Bullish candle | `#2EE6A8` |
| Bearish candle | `#FF4D6D` |
| Buy marker | `#19FF00` |
| Sell marker | `#FF0000` |
| Grid | `#2B303A` |

Screenshot references from the GainzAlgo mobile website are the visual source of truth.

## Deliverables

- Android APK
- iOS IPA
- Public GitHub repository
- README covering data provider, setup, architecture, and limitations

## Implementation status snapshot

| Area | Status |
| --- | --- |
| Expo/TypeScript foundation, theme, ChartScreen shell | Done (Phase 1) |
| Official scope docs + BTC/USDT defaults + market-data architecture | Done |
| Interactive candlestick chart + GainzAlgo mobile chrome | Done (Phase 2) |
| Binance REST/WebSocket wired into chart UI | Done (Phase 3) |
| Historical candle Replay | Done (Phase 4) |
| Aggregate-trade Replay | Done (Phase 4 final) |
| Alerts panel + demo EMA engine | Done (Phase 5) |
| APK / IPA builds | Not started |

## Remaining technical blockers / risks

1. **No proprietary signal API** — demo alerts cannot claim V2 Alpha authenticity.
2. **No backend** — reliable background alert delivery / webhook fan-out is limited on-device.
3. **Tick replay** — OHLC-only data cannot provide true tick playback for `1 tick` / sub-candle intervals.
4. **Chart library choice** — candlestick + volume rendering approach still needs selection and Expo compatibility validation.
5. **Device network policy** — Binance hosts must remain reachable on Android/iOS builds; regional blocks must be reported, not bypassed.
6. **Webhook secret handling** — secrets must not persist in AsyncStorage or source control; destination UX must reflect that constraint.
7. **Deadline pressure** — final APK/IPA + public repo needed by Dec 7, 2026 10 AM EST.
