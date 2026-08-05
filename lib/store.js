import { get, put } from "@vercel/blob";

// These are private Vercel Blob objects inside the connected Vercel Blob store.
// They intentionally use fixed names so each write replaces the same JSON file.
const STATE_FILE = "replit-keepalive/state.json";
const LOGS_FILE = "replit-keepalive/logs.json";
const MAX_LOGS = 100;

function blobOptions() {
  return { access: "private" };
}

async function readJson(pathname, fallback) {
  const blob = await get(pathname, blobOptions());
  if (!blob) return fallback;

  const response = new Response(blob.stream);
  const text = await response.text();
  if (!text) return fallback;
  return JSON.parse(text);
}

async function writeJson(pathname, value) {
  await put(pathname, JSON.stringify(value, null, 2), {
    ...blobOptions(),
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json; charset=utf-8",
  });
}

export async function getKeepAliveState() {
  const state = await readJson(STATE_FILE, null);
  const logs = await readJson(LOGS_FILE, []);

  // First run defaults to ON and creates the human-readable state file.
  if (!state) {
    const initial = {
      enabled: true,
      updatedAt: new Date().toISOString(),
      lastPing: logs[0] || null,
    };
    await writeJson(STATE_FILE, initial);
    return initial;
  }

  return {
    enabled: Boolean(state.enabled),
    updatedAt: state.updatedAt || null,
    lastPing: state.lastPing || logs[0] || null,
  };
}

export async function setKeepAliveEnabled(enabled) {
  const current = await getKeepAliveState();
  const state = {
    ...current,
    enabled: Boolean(enabled),
    updatedAt: new Date().toISOString(),
  };
  await writeJson(STATE_FILE, state);
  return state;
}

export async function recordPing(result) {
  const current = await getKeepAliveState();
  const entry = {
    ...result,
    recordedAt: new Date().toISOString(),
  };
  const logs = await readJson(LOGS_FILE, []);
  const nextLogs = [entry, ...logs].slice(0, MAX_LOGS);

  // Keep the latest result in state.json and the rolling history in logs.json.
  await writeJson(LOGS_FILE, nextLogs);
  await writeJson(STATE_FILE, {
    ...current,
    lastPing: entry,
  });
}