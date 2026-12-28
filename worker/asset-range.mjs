// Byte ranges for the welcome video (#wlcme t4). Cloudflare's static assets ignore Range and answer 200 with the whole file
// (measured 2026-12-28, docs/decisions/2026-12-28-welcome-video-in-the-app.md), and an iPhone will not play a video from a
// server that does that. So the Worker is asked first (wrangler.jsonc run_worker_first) and cuts the piece itself.

export const RANGED_ASSET_PATH = "/onboarding/welcome-video.mp4";

/** [first, last] byte, inclusive; null to send the whole file; "unsatisfiable" for a start past the end. */
export function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header ?? "");
  if (!m || (m[1] === "" && m[2] === "")) return null; // absent, several ranges or nonsense: the whole file
  if (m[1] === "") {
    const n = Number(m[2]);
    return n === 0 ? "unsatisfiable" : [Math.max(size - n, 0), size - 1];
  }
  const first = Number(m[1]);
  const last = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  if (first >= size) return "unsatisfiable";
  return last < first ? null : [first, last];
}

/** The video from the ASSETS binding, as 200, 206 or 416. */
export async function rangedAsset(request, env) {
  if (request.method !== "GET" && request.method !== "HEAD") return env.ASSETS.fetch(request);
  const header = request.headers.get("range");
  if (!header) {
    const whole = await env.ASSETS.fetch(request);
    const out = new Response(whole.body, whole);
    out.headers.set("accept-ranges", "bytes");
    return out;
  }
  const full = await env.ASSETS.fetch(new Request(request.url));
  if (full.status !== 200) return full;
  const bytes = await full.arrayBuffer();
  const headers = new Headers(full.headers);
  headers.set("accept-ranges", "bytes");
  const range = parseRange(header, bytes.byteLength);
  if (range === "unsatisfiable") {
    headers.set("content-range", `bytes */${bytes.byteLength}`);
    headers.set("content-length", "0");
    return new Response(null, { status: 416, headers });
  }
  const [first, last] = range ?? [0, bytes.byteLength - 1];
  if (range) headers.set("content-range", `bytes ${first}-${last}/${bytes.byteLength}`);
  headers.set("content-length", String(last - first + 1));
  const body = request.method === "HEAD" ? null : new Uint8Array(bytes, first, last - first + 1);
  return new Response(body, { status: range ? 206 : 200, headers });
}
