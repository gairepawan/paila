# Scheduled Reminder Notifier (Cloudflare Worker Template)

GitHub Pages hosts only static frontend files, so scheduled **Twilio SMS** or **ntfy** alerts run securely inside a tiny serverless worker with secrets kept outside your public repository.

## Required Secrets (`wrangler secret put ...`)

- `FIREBASE_SERVICE_ACCOUNT_JSON`: Service account JSON with read access to `paila-db`.
- `FIRESTORE_PROJECT_ID`: `starlit-century-33zd3`
- `FIRESTORE_DATABASE_ID`: `paila-db`
- *(Optional, for Twilio SMS)* `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`

## Deploy (free Cloudflare Workers cron)

1. `npm install -g wrangler`
2. Add your secrets via `wrangler secret put <NAME>`.
3. Deploy with `wrangler deploy` using a cron trigger (`crons = ["*/5 * * * *"]`).

For instant **\$0** testing without deploying a worker, open **Settings & Backup → Free Push Topic (ntfy.sh)** in Paila, subscribe to a hard-to-guess topic in the free **ntfy** mobile app, and tap **Send Test**.
