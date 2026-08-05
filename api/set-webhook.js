import { telegram } from "../lib/telegram.js";

export default async function handler(req, res) {
  const setupSecret = process.env.SETUP_SECRET;
  const provided = req.query?.secret || req.headers["x-setup-secret"];
  if (!setupSecret || provided !== setupSecret) {
    return res.status(401).json({ ok: false, error: "unauthorized" });
  }

  if (req.method !== "GET" && req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  }

  const baseUrl = process.env.PUBLIC_URL || `https://${process.env.VERCEL_URL}`;
  if (!baseUrl || baseUrl.includes("undefined")) {
    return res.status(500).json({
      ok: false,
      error: "Set PUBLIC_URL to the deployed HTTPS Vercel URL.",
    });
  }

  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const payload = {
    url: `${baseUrl.replace(/\/$/, "")}/api/telegram`,
    allowed_updates: ["message", "callback_query"],
  };
  if (webhookSecret) payload.secret_token = webhookSecret;

  try {
    const result = await telegram("setWebhook", payload);
    return res.status(200).json({
      ok: true,
      webhook: payload.url,
      telegram: result,
    });
  } catch (error) {
    return res.status(500).json({ ok: false, error: error.message });
  }
}