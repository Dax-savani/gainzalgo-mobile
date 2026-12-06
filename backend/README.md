# GainzAlgo Mobile — Email Backend

Minimal Node.js + Express + PostgreSQL service for Brevo transactional email:

- Anonymous installation authentication
- Email ownership verification (single-use hashed tokens)
- Test emails
- BUY/SELL alert emails

Private Brevo credentials stay on this server. The mobile app only stores `EXPO_PUBLIC_EMAIL_API_URL` and installation credentials in SecureStore.

## Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env — set BREVO_API_KEY, DATABASE_URL, PUBLIC_BASE_URL,
# INSTALLATION_TOKEN_SECRET, and recipient mode / allowlist as needed
```

Create a PostgreSQL database, then:

```bash
npm run migrate
npm run dev
```

Health check:

```bash
curl http://localhost:3001/health
```

## Recipient access modes

| `EMAIL_RECIPIENT_MODE` | Behavior |
| --- | --- |
| `allowlist` (default) | Only addresses in `EMAIL_ALLOWED_RECIPIENTS` may request verification or receive mail. Empty allowlist rejects everyone (safe public-repo default). |
| `public` | Any syntactically valid email may request verification. Abuse quotas still apply. Alert/test mail still goes only to the **verified** address for that installation. |

Enable public mode in Render only after reviewing the quotas below. To stop abuse, set `EMAIL_RECIPIENT_MODE=allowlist` again (optionally with a tight allowlist). No mobile rebuild is required for mode changes.

## Required environment variables

See `.env.example`. Important:

| Variable | Purpose |
| --- | --- |
| `BREVO_API_KEY` | Server-only Brevo transactional key |
| `BREVO_SENDER_EMAIL` | Verified sender |
| `PUBLIC_BASE_URL` | Public HTTPS origin used in verification links |
| `DATABASE_URL` | PostgreSQL connection string |
| `INSTALLATION_TOKEN_SECRET` | ≥32 chars; hashes installation + verification tokens |
| `EMAIL_RECIPIENT_MODE` | `allowlist` or `public` (default `allowlist`) |
| `EMAIL_ALLOWED_RECIPIENTS` | Comma-separated allowlist for allowlist mode |
| `EMAIL_VERIFICATION_EXPIRY_MINUTES` | Token lifetime (default 30) |
| `EMAIL_RESEND_COOLDOWN_SECONDS` | Confirmation resend cooldown (default 60) |
| `EMAIL_VERIFY_HOURLY_PER_RECIPIENT` | Verification emails / recipient / hour (default 3) |
| `EMAIL_VERIFY_HOURLY_PER_INSTALLATION` | Verification emails / installation / hour (default 5) |
| `EMAIL_VERIFY_HOURLY_PER_IP` | Verification emails / IP / hour (default 10) |
| `EMAIL_VERIFY_GLOBAL_DAILY_LIMIT` | Reserved daily confirmation budget (default 30) |
| `EMAIL_TEST_DAILY_PER_INSTALLATION` | Test emails / installation / day (default 3) |
| `EMAIL_DAILY_LIMIT_PER_INSTALLATION` | Total outbound emails / installation / day (default 10) |
| `EMAIL_DAILY_LIMIT_PER_RECIPIENT` | Total outbound emails / recipient / day (default 10) |
| `EMAIL_GLOBAL_DAILY_LIMIT` | Total outbound emails / day (default 100) |
| `INSTALLATION_CREATE_PER_IP_PER_MINUTE` | New installations / IP / minute (default 5) |
| `INSTALLATION_CREATE_DAILY_PER_IP` | New installations / IP / day (default 20) |

Keep `EMAIL_GLOBAL_DAILY_LIMIT` and `EMAIL_VERIFY_GLOBAL_DAILY_LIMIT` safely under your Brevo plan allowance. Verification consumes both the verification budget and the total outbound budget so trading alerts cannot exhaust confirmation capacity unnoticed.

## Scripts

```bash
npm run typecheck
npm test
npm run build
npm start
npm run migrate
```

## Physical device + local backend

1. Run the backend on your computer.
2. Set `frontend/.env` `EXPO_PUBLIC_EMAIL_API_URL` to `http://<LAN-IP>:3001` (not `localhost`).
3. For **verification links**, `PUBLIC_BASE_URL` must be reachable from the phone’s browser (LAN IP on same Wi‑Fi, or a deployed HTTPS URL). Email clients cannot open `localhost` on the phone as your computer.

## Deployment (Render)

1. Create / use managed PostgreSQL (Neon).
2. Deploy this `backend/` folder as a Node web service (Root Directory: `backend`).
3. Set environment variables on the host (do not commit secrets).
4. Start command: `npm run migrate && npm run build && npm start`
5. Health path: `/health`
6. Set `frontend/.env` `EXPO_PUBLIC_EMAIL_API_URL` to the public HTTPS URL.
7. Set `PUBLIC_BASE_URL` to the same public HTTPS origin.
8. To allow any valid recipient: set `EMAIL_RECIPIENT_MODE=public` on Render after review. To restrict again: `EMAIL_RECIPIENT_MODE=allowlist`.

Migrations are additive. `002_rate_limit_window_text.sql` widens rate-limit window ids to TEXT for hourly buckets.

## Security notes

- Default mode is allowlist; public mode is explicit.
- Clients never choose sender, subject, HTML, or arbitrary alert recipients — only the verified destination for their installation is used.
- Verification tokens are hashed; GET never consumes tokens; confirm is single-use and bound to the token email.
- Changing email invalidates prior pending tokens and requires a new confirmation.
- Alert/test/verification delivery is deduplicated in PostgreSQL.
- Rate limits use atomic PostgreSQL counters (survive restarts / concurrent requests).
- Express `trust proxy` is set to `1` for Render’s single hop; IP limits use `req.ip`.
- Provider “accepted” ≠ confirmed inbox delivery.
- Server does **not** re-validate EMA crossovers against Binance independently; it enforces payload shape, freshness, verified recipient, quotas, and dedupe. Treat that as a remaining limitation under free-tier constraints.

## Foreground limitation

Trading signals are generated by the mobile app. Emails are sent only while the app evaluates live candles in the foreground. Continuous closed-app monitoring needs a separate market-data worker (out of scope).

## Free email quota limitations

Brevo free tiers are finite. Application quotas above are meant to stay below that ceiling and to reserve confirmation capacity. If the provider rate-limits or rejects mail, the API returns an error — the app must not show fake delivery success.
