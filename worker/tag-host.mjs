// The tag host (#tgdom): tg.<platform domain>, which serves a scanned QR code or tapped card for ANY shelter.
//
// The address is /<shelter number>/e/<code> or /<shelter number>/r/<code> (0513 shelters.number), and the same number in front of
// /api/photos/<id> for the picture on the page. The number is looked up once (resolve_shelter_by_number, service role), the shelter
// goes on the request as x-shelter-id, and the path is rewritten to the one the app already serves (/e/<code>, /r/<code>, /api/photos/<id>),
// so the pages themselves are the ones every shelter's own address uses. The tag host serves nothing else: any other path is a 404 here,
// so it cannot be used to browse a shelter's website, which may be locked or off.
//
// Inbound x-shelter-id, x-public-site, x-shelter-archived and x-tg-number are always removed first: a visitor chooses none of them.
// x-public-site is set to "open" for these pages only: a scan is the permission (Lutan, 2026-12-10), not the shelter's website setting.
// A lookup that fails, or a number nobody holds (or an archived shelter), is a 404 and never another shelter's page.

const TTL_MS = 60_000;
const cache = new Map(); // number -> { id: string | null, until: number }
const PATH = /^\/(\d{1,6})\/(e\/[^/]+|r\/[^/]+|api\/photos\/[^/]+)\/?$/;

export function tagHostFor(env) {
  const p = (env.PLATFORM_HOST ?? "").trim().toLowerCase().replace(/^www\./, "");
  return p ? `tg.${p}` : null;
}

export async function resolveShelterNumber(env, number, fetchImpl = fetch, now = Date.now()) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const hit = cache.get(number);
  if (hit && hit.until > now) return hit.id;
  try {
    const res = await fetchImpl(`${env.SUPABASE_URL.replace(/\/$/, "")}/rest/v1/rpc/resolve_shelter_by_number`, {
      method: "POST",
      headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ p_number: number }),
    });
    if (!res.ok) return null; // not remembered
    const body = await res.json();
    const id = typeof body === "string" ? body : null;
    cache.set(number, { id, until: now + TTL_MS });
    return id;
  } catch {
    return null;
  }
}

/** Null when the request is not for the tag host; a Response (404) or a rewritten Request when it is. */
export async function handleTagHost(request, env, fetchImpl) {
  const url = new URL(request.url);
  const tagHost = tagHostFor(env);
  if (!tagHost || url.hostname.toLowerCase() !== tagHost) return null;
  const notFound = () => new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  // Built files carry no shelter and are the same for everyone.
  if (url.pathname.startsWith("/_next/static/")) return request;
  const m = PATH.exec(url.pathname);
  if (!m || (request.method !== "GET" && request.method !== "HEAD")) return notFound();
  const id = await resolveShelterNumber(env, Number(m[1]), fetchImpl);
  if (!id) return notFound();
  const headers = new Headers(request.headers);
  for (const h of ["x-shelter-id", "x-public-site", "x-shelter-archived", "x-tg-number"]) headers.delete(h);
  headers.set("x-shelter-id", id);
  headers.set("x-public-site", "open");
  headers.set("x-tg-number", String(Number(m[1])));
  const rewritten = new URL(request.url);
  rewritten.pathname = `/${m[2]}`;
  return new Request(rewritten, new Request(request, { headers }));
}

export function clearTagHostCache() {
  cache.clear();
}
