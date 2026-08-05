limport { getKeepAliveState, recordPing } from "../lib/store.js";

function authorized(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  return req.headers.authorization === `Bearer ${secret}`;
}

export default async function handler(req, res) {
  if (!authorized(req)) {
    return res.status(401).json({ ok: false, error: "unauthorized" });
  }

  if (req.method !== "GET") {
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  }

  const state = await getKeepAliveState();
  const ts = new Date().toISOString();

  if (!state.enabled) {
    const result = {
      ok: true,
      enabled: false,
      pinged: false,
      status: null,
      error: null,
      ts,
    };
    await recordPing(result);
    return res.status(200).json(result);
  }

  const url = process.env.REPLIT_URL;
  if (!url) {
    const result = {
      ok: false,
      enabled: true,
      pinged: false,
      status: null,
      error: "REPLIT_URL env var not set",
      ts,
    };
    await recordPing(result);
    return res.status(200).json(result);
  }

  let ok = false;
  let status = null;
  let error = null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      headers: { "User-Agent": "vercel-replit-keepalive/2.0" },
    });
    status = response.status;
    ok = response.ok;
  } catch (err) {
    error = err.name === "AbortError" ? "timeout after 10s" : err.message;
  } finally {
    clearTimeout(timer);
  }

  const result = {
    ok,
    enabled: true,
    pinged: true,
    status,
    error,
    ts,
  };
  await recordPing(result);
  return res.status(200).json(result);
}
