# Scheduled Reminder Notifier (Cloudflare Worker)

GitHub Pages hosts only static frontend files, so scheduled **ntfy.sh** push alerts or **Twilio SMS** run securely inside the included free-tier Cloudflare Worker ([`worker.js`](./worker.js)) with secrets kept outside your public repository.

## Files
- [`worker.js`](./worker.js) — Checks `pailaWorkspaces` every 5 minutes and fires reminders due in the current 5-minute window (honoring each user's saved `timezone`).
- [`wrangler.toml.example`](./wrangler.toml.example) — Copy to `wrangler.toml` before deploying.

## Required Secrets (`wrangler secret put ...`)

- `FIREBASE_SERVICE_ACCOUNT_JSON`: Service account JSON with read access to `paila-db`.
- *(Optional, for paid Twilio SMS)* `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`

## Deploy (free Cloudflare Workers cron)

1. `npm install -g wrangler`
2. `cp wrangler.toml.example wrangler.toml`
3. Add your secret: `wrangler secret put FIREBASE_SERVICE_ACCOUNT_JSON`
4. Deploy: `wrangler deploy`

> **Zero-setup option:** For instant **\$0** testing without deploying a worker, open **Settings & Backup → Free Push Topic (ntfy.sh)** in Paila, subscribe to a hard-to-guess topic in the free **ntfy** mobile app, and tap **Send Test**—or tap the **Calendar (`+`)** button on any reminder to add it straight to Apple / Google Calendar (`.ics`).
