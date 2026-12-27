// GET /api/pi-status: can the Worker reach the Pi? (#pirdo, docs/decisions/2026-12-27-read-only-when-pi-lost.md)
// Answered by the Worker itself, never proxied: it must answer when the Pi is gone. Signed-in pages poll it.

import { ORIGIN_DOWN_STATUSES } from "./origin.mjs";

export const PI_STATUS_PATH = "/api/pi-status";
const PROBE_TIMEOUT_MS = 5_000;
// One answer per isolate for this long, so many open tabs do not each probe the Pi.
const KEEP_MS = 8_000;

let last = null; // { at, host, up }

async function probe(env) {
  try {
    const response = await fetch(`https://${env.ORIGIN_HOST}/api/version`, {
      method: "HEAD",
      headers: { "x-origin-key": env.ORIGIN_KEY ?? "" },
      redirect: "manual",
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    return !ORIGIN_DOWN_STATUSES.has(response.status);
  } catch {
    return false;
  }
}

/** The answer, or null when this request is not for it. With no ORIGIN_HOST the Worker is the app, so it is up. */
export async function handlePiStatus(request, env, now = Date.now()) {
  if (new URL(request.url).pathname !== PI_STATUS_PATH) return null;
  if (request.method !== "GET") return new Response("Method not allowed", { status: 405 });
  let up = true;
  if (env.ORIGIN_HOST) {
    if (!last || last.host !== env.ORIGIN_HOST || now - last.at >= KEEP_MS) last = { at: now, host: env.ORIGIN_HOST, up: await probe(env) };
    up = last.up;
  }
  return new Response(JSON.stringify({ up }), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
