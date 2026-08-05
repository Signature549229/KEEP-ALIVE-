# Replit Keep-Alive + Telegram Controls

Standalone Vercel project that pings a Replit URL every five minutes and
provides Telegram ON/OFF/status controls.

```text
Vercel Cron (*/5 min)
    -> GET /api/ping
    -> ON:    GET REPLIT_URL
    -> OFF:   skip the request and return pinged=false

Telegram webhook
    -> /ping_on, /ping_off, /ping_status
    -> inline ON/OFF + Status buttons
```

## Important: Telegram polling conflict

Telegram does not allow the same bot token to use `getUpdates` polling and a
webhook at the same time. The existing `vscode_server.py` uses polling.

For this standalone Vercel webhook, create a **separate Telegram bot token**
with BotFather, or remove polling from the existing bot before using the same
token. Do not set this webhook on the token used by the running Python bot
unless you intentionally migrate that bot from polling to webhook mode.

## Required Vercel environment variables

Set these in the Vercel project:

| Variable | Purpose |
|---|---|
| `REPLIT_URL` | Stable public HTTPS URL to ping |
| `TELEGRAM_BOT_TOKEN` | Token for the Telegram bot used by this webhook |
| `TELEGRAM_CHAT_ID` | Only this chat can control the keep-alive |
| `BLOB_READ_WRITE_TOKEN` | Automatically added when this Vercel project is connected to a private Vercel Blob store |
| `TELEGRAM_WEBHOOK_SECRET` | Random secret for Telegram webhook requests |
| `SETUP_SECRET` | Random secret protecting `/api/set-webhook` |
| `CRON_SECRET` | Optional; protects `/api/ping` when Vercel sends its cron auth header |
| `PUBLIC_URL` | Optional deployed URL; otherwise Vercel uses `VERCEL_URL` |

### Create the Vercel storage

In the Vercel project, open **Storage → Create Database → Blob**, create a
**private** Blob store, and connect it to this project. Vercel adds
`BLOB_READ_WRITE_TOKEN` automatically.

The application stores two private JSON files in that Vercel Blob store:

```text
replit-keepalive/state.json
replit-keepalive/logs.json
```

`state.json` contains the current ON/OFF state and latest ping result.
`logs.json` contains the latest 100 ping results. These are Vercel Blob files,
not files in the temporary serverless-function filesystem.

The first state read defaults to `Ping ON` and saves that state persistently.
After that, ON/OFF survives Vercel cold starts and redeployments. No Redis
account or Redis environment variable is needed.

## Deploy

```bash
npm install
npx vercel deploy --prod
```

Set `PUBLIC_URL` to the final HTTPS deployment URL if it is not already set,
then redeploy once so the environment is available.

## Connect the Telegram webhook

Open this URL once in a browser or with `curl`:

```text
https://YOUR_VERCEL_DOMAIN/api/set-webhook?secret=YOUR_SETUP_SECRET
```

Expected response includes:

```json
{ "ok": true, "webhook": "https://.../api/telegram" }
```

The endpoint passes `TELEGRAM_WEBHOOK_SECRET` to Telegram as its
`secret_token`, and the webhook handler verifies the matching Telegram header.

## Telegram controls

```text
/start
/menu
/ping_on
/ping_off
/ping_status
```

`/ping_off` does not disable or delete the Vercel Cron schedule. The schedule
still invokes `/api/ping`, but the function reads `state.json`, returns HTTP
200 with `"pinged": false`, writes the result to `logs.json`, and does **not**
contact `REPLIT_URL`. This avoids a redeploy just to toggle keep-alive.

When ON:

```json
{ "ok": true, "enabled": true, "pinged": true, "status": 200 }
```

When OFF:

```json
{ "ok": true, "enabled": false, "pinged": false, "status": null }
```

## URL guidance

Use a stable public Replit URL in `REPLIT_URL`. A Cloudflare Quick Tunnel URL
can change after restart, so it is not a reliable permanent target. If the
Replit URL changes, update `REPLIT_URL` in Vercel and redeploy.

## Security notes

- Never commit bot tokens, Blob tokens, or setup secrets.
- Keep the Vercel Blob store private. The JSON files contain operational state
  and ping history.
- `TELEGRAM_CHAT_ID` restricts controls to one Telegram chat.
- Keep `TELEGRAM_WEBHOOK_SECRET` enabled.
- Keep `SETUP_SECRET` enabled and do not share the setup URL.
- `CRON_SECRET` is optional but recommended for protecting manual calls to
  `/api/ping`.