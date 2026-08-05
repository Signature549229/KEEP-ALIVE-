import {
  getKeepAliveState,
  setKeepAliveEnabled,
} from "../lib/store.js";
import {
  htmlStatus,
  isAllowedChat,
  keyboard,
  telegram,
} from "../lib/telegram.js";

function validWebhook(req) {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
  return (
    !expected ||
    req.headers["x-telegram-bot-api-secret-token"] === expected
  );
}

function command(text) {
  return String(text || "").trim().split(/\s+/)[0].toLowerCase().split("@")[0];
}

async function sendStatus(chatId) {
  const state = await getKeepAliveState();
  return telegram("sendMessage", {
    chat_id: chatId,
    text: htmlStatus(state),
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: keyboard(state.enabled),
  });
}

async function handleCallback(callback) {
  const chatId = callback?.message?.chat?.id;
  if (!isAllowedChat(chatId)) return;

  const data = callback.data || "";
  if (data === "keepalive:on") {
    await setKeepAliveEnabled(true);
  } else if (data === "keepalive:off") {
    await setKeepAliveEnabled(false);
  }

  await telegram("answerCallbackQuery", {
    callback_query_id: callback.id,
    text: data === "keepalive:on"
      ? "Ping ON kar diya"
      : data === "keepalive:off"
        ? "Ping OFF kar diya"
        : "Status refreshed",
  });

  if (callback.message?.message_id) {
    const state = await getKeepAliveState();
    await telegram("editMessageText", {
      chat_id: chatId,
      message_id: callback.message.message_id,
      text: htmlStatus(state),
      parse_mode: "HTML",
      disable_web_page_preview: true,
      reply_markup: keyboard(state.enabled),
    });
  }
}

async function handleMessage(message) {
  const chatId = message?.chat?.id;
  if (!isAllowedChat(chatId)) return;

  const cmd = command(message.text);
  if (cmd === "/ping_on") {
    const state = await setKeepAliveEnabled(true);
    await telegram("sendMessage", {
      chat_id: chatId,
      text: "✅ Ping ON kar diya.\n\n" + htmlStatus(state),
      parse_mode: "HTML",
      reply_markup: keyboard(state.enabled),
    });
  } else if (cmd === "/ping_off") {
    const state = await setKeepAliveEnabled(false);
    await telegram("sendMessage", {
      chat_id: chatId,
      text: "🛑 Ping OFF kar diya.\n\n" + htmlStatus(state),
      parse_mode: "HTML",
      reply_markup: keyboard(state.enabled),
    });
  } else if (cmd === "/ping_status" || cmd === "/start" || cmd === "/menu") {
    await sendStatus(chatId);
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).json({ ok: true, service: "telegram-webhook" });
  }
  if (!validWebhook(req)) {
    return res.status(401).json({ ok: false, error: "unauthorized" });
  }

  try {
    if (req.body?.callback_query) {
      await handleCallback(req.body.callback_query);
    } else if (req.body?.message) {
      await handleMessage(req.body.message);
    }
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("Telegram webhook error:", error);
    return res.status(500).json({ ok: false, error: error.message });
  }
}