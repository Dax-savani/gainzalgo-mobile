# GainzAlgo Mobile — User Guide

This guide explains how to use the app: the live chart, **Replay**, and alert destinations (email, Discord, and HTTPS webhook).

---

## 1. Open the app

1. Install **Expo Go** on your Android or iOS device, **or** install the provided Android APK.
2. For development: from `frontend/`, run `npm start` (or `npx expo start --go --tunnel` on mobile data), then open the project in Expo Go.
3. The home screen is the **BTC/USDT** chart. No login or signup is required.

Set `frontend/.env` if email features are used:

```text
EXPO_PUBLIC_EMAIL_API_URL=https://gainzalgo-mobile.onrender.com
```

---

## 2. Live chart basics

- Instrument: **BTC/USDT** only.
- Choose a timeframe from the chart timeframe control (**1m, 15m, 1h, 4h, 1D, 1W**).
- Pinch / drag to zoom and pan; use the crosshair to inspect OHLC.
- **LIVE** indicators show whether market data is connected.
- Green/red **BUY** / **SELL** markers come from the demo **EMA 9/21** crossover strategy (not proprietary GainzAlgo V2 Alpha).

Bottom bar actions include **Replay** and **Alerts**.

---

## 3. Replay — complete guide

Replay lets you scrub through **historical** market data on the chart without changing the live feed’s stored series. While Replay is active, the visible chart shows the Replay series. Live WebSocket data may continue in the background but does **not** rewrite the Replay view. **Replay never sends email, Discord, or webhook alerts.**

### 3.1 Start Replay

1. Tap **Replay** on the bottom action bar (or use the overflow menu → Replay).
2. A banner asks you to **tap a candle** to choose the start.
3. Tap a **closed historical candle** (not the latest unfinished live tip).
4. Replay starts from that bar (paused until you press Play).

You cannot start Replay on the latest completed tip in a way that leaves no future history to play.

### 3.2 Toolbar controls

| Control | What it does |
| --- | --- |
| **Play / Pause** | Starts or freezes playback |
| **Step** | Advances one Replay interval |
| **Skip** | Jumps to the next chart candle boundary, then stays paused |
| **Speed** | Wall-clock playback speed (see below) |
| **Interval** | How far each step advances (candle step vs aggregate-trade mode) |
| **Help (?)** | In-app Replay help sheet |
| **Hide** | Hides the toolbar; playback can keep running |
| **Scissors / reselect** | Pick a new start from the full historical series |
| **Exit** | Leaves Replay and **restores the live chart** |

### 3.3 Speeds

Available speeds: **0.1x, 0.2x, 0.3x, 0.5x, 1x, 2x, 3x, 5x, 7x, 10x**.

At **1x**, candle-mode cadence is based on about **350 ms** wall-clock per step. Higher speeds shorten the delay; lower speeds lengthen it.

### 3.4 Intervals and two Replay modes

**Candle Replay**  
Used when the selected interval maps cleanly onto whole chart bars (for example replaying 15m bars on a 15m chart, or stepping multiple bars when the interval is larger than the chart timeframe). Each step reveals the next completed historical candle(s).

**Aggregate-trade Replay**  
Used for fine intervals that are smaller than the chart timeframe, or special modes:

- **1 tick** — advances by **one Binance aggregate trade** (`aggTrades`). This is **not** a raw individual exchange execution.
- **150 ms / 350 ms / 650 ms** — advances by historical **market-time windows** of aggregate trades and rebuilds forming OHLC/volume from those trades.
- Other sub-chart intervals (for example 1m steps on a 15m chart) also use aggregate-trade data when a pure candle step is not possible.

Data source for trade mode: Binance public REST `GET /api/v3/aggTrades`.

### 3.5 Progress and viewport

- A progress counter shows how far Replay has advanced through the session.
- The chart viewport follows Replay so the current bar stays usable on a phone screen.
- Completing Replay clamps at the end; you can reselect a start and run again.

### 3.6 Exit and live isolation

- **Exit** always returns to the live BTC/USDT chart and live updates.
- Live and Replay datasets are isolated: exiting does not leave Replay candles as “fake live” data.
- Alerts are not delivered during Replay (no email / Discord / webhook sends from Replay playback).

### 3.7 Tips

- Prefer starting Replay a comfortable distance before the area you want to study.
- Use **Step** for precise bar-by-bar review; use higher **Speed** for a quick scrub.
- Use **Skip** when you want the next full chart candle and then pause to inspect.
- Open **Help** on the Replay toolbar anytime for the short in-app checklist.

---

## 4. Alerts overview

1. Open **Alerts** from the bottom bar (or indicator bell / overflow).
2. Three tabs:
   - **This chart** — timeframe, BUY/SELL side, which destination channels are enabled
   - **All alerts** — the saved BTC/USDT rule; **Save** / **Discard**
   - **Destinations** — email, Discord, webhook setup
3. Edits are **draft** until you **Save**. Closing with unsaved changes asks you to discard or keep editing.
4. Only **saved** rules fire on live completed candles. Demo strategy: EMA 9/21.

---

## 5. Add a Discord webhook

1. In Discord: Server settings → Integrations → Webhooks → **New Webhook** (or edit an existing one).
2. Copy the webhook URL (`https://discord.com/api/webhooks/...` or `discordapp.com`).
3. In the app: **Alerts → Destinations**.
4. Destination type: **Discord webhook**.
5. Paste the URL → **Add destination**.
6. Open **All alerts**, enable the **Discord** channel on the rule, then **Save**.
7. Optional: **Send test alert** on that destination to verify delivery.

Security notes:

- The full webhook URL is stored in **SecureStore**, not in plain AsyncStorage snapshots.
- Only Discord HTTPS webhook hosts are accepted.
- Do not share webhook URLs publicly; anyone with the URL can post to your channel.

---

## 6. Add a generic HTTPS webhook

1. **Alerts → Destinations**.
2. Destination type: **Webhook**.
3. Enter a public **HTTPS** URL (no `localhost`, no private IPs, no credentials embedded in the URL).
4. **Add destination** → enable **Webhook** on the saved rule → **Save**.
5. Optional: **Send test alert**.

The app posts a JSON alert payload when a matching live signal fires (foreground only).

---

## 7. Add and verify email

1. Ensure `EXPO_PUBLIC_EMAIL_API_URL` points at the email backend.
2. **Alerts → Destinations → Email**.
3. Enter your email address.
4. Tap **Send confirmation link**.
5. Open the email on your phone/computer, open the link, and **confirm** ownership in the browser (GET shows the page; confirmation is an explicit submit).
6. Return to the app and tap **Check verification status** (or wait for polling while awaiting verification).
7. When status is **Verified**, optionally **Send test email**.
8. On **This chart** / **All alerts**, enable the **Email** channel and **Save**.

Notes:

- Email is sent only to the **verified** address for this app installation.
- Changing email requires a new confirmation; the old address is not left verified.
- Typing an email should not reset while the live chart updates.
- Provider “accepted” is not the same as guaranteed inbox delivery (check spam, Brevo/Gmail filters, quotas).
- Replay does not send emails.

---

## 8. Quick troubleshooting

| Issue | What to try |
| --- | --- |
| Chart not live | Check network / Binance availability; pull to retry or change timeframe |
| Replay won’t start | Tap an older **closed** candle, not the live tip |
| Discord/webhook test fails | Re-check URL HTTPS rules; Save destination; try again |
| Email confirmation missing | Check spam; confirm backend URL; wait for cooldown / rate limits |
| No alerts while studying Replay | Expected — deliveries are disabled in Replay |
| Alerts only sometimes | App must be in the **foreground** for evaluation |

---

## 9. Related docs

- `README.md` — setup, data provider, stack, and developer notes  
- `backend/README.md` — running or deploying the email API  
