const TELEGRAM_API = "https://api.telegram.org/bot";

function token() {
  if (!process.env.TELEGRAM_BOT_TOKEN) {
    throw new Error("TELEGRAM_BOT_TOKEN is not configured.");
  }
  return process.env.TELEGRAM_BOT_TOKEN;
}

export function isAllowedChat(chatId) {
  const allowed = process.env.TELEGRAM_CHAT_ID;
  return Boolean(allowed) && String(chatId) === String(allowed);
}

export async function telegram(method, payload) {
  const response = await fetch(`${TELEGRAM_API}${token()}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok || !data.ok) {
    throw new Error(data.description || `Telegram ${method} failed`);
  }
  return data.result;
}

export function keyboard(enabled) {
  return {
    inline_keyboard: [
      enabled
        ? [{ text: "🔴 Ping OFF", callback_data: "keepalive:off" }]
        : [{ text: "🟢 Ping ON", callback_data: "keepalive:on" }],
      [
        { text: "📊 Status", callback_data: "keepalive:status" },
        { text: "🔄 Refresh", callback_data: "keepalive:status" },
      ],
    ],
  };
}

export function htmlStatus(state) {
  const mode = state.enabled
    ? "🟢 <b>Ping ON</b>"
    : "🔴 <b>Ping OFF</b>";
  const last = state.lastPing;

  let lastLine = "📡 Last ping: <i>abhi tak nahi hua</i>";
  if (last) {
    const result = last.ok ? "✅ successful" : "⚠️ failed";
    const target = last.pinged ? "Replit URL contacted" : "request skipped";
    lastLine =
      `📡 Last ping: <b>${result}</b>\n` +
      `🛰️ Action: ${target}\n` +
      `🕒 Time: <code>${last.recordedAt || last.ts || "unknown"}</code>` +
      (last.status ? `\n📥 HTTP: <code>${last.status}</code>` : "") +
      (last.error ? `\n⚠️ Error: <code>${escapeHtml(last.error)}</code>` : "");
  }

  return (
    "🔧 <b>REPLIT KEEP-ALIVE</b>\n" +
    "━━━━━━━━━━━━━━━━\n" +
    `${mode}\n` +
    `${state.enabled
      ? "Vercel Cron next run par Replit URL ping hoga."
      : "OFF mode: next Cron run par Replit URL ko ping nahi kiya jayega."}\n\n` +
    `${lastLine}`
  );
}

function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character]
  );
}