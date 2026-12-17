// Bills by email (#vmail t3, docs/decisions/2026-12-15-bills-by-email.md): Cloudflare Email Routing hands a message addressed to
// bills.<shelter key>@ or medical.<shelter key>@ (or bare bills@ / medical@ on a shelter's own domain) to the Worker's email() handler. This does almost nothing on purpose (Workers Free has 10 ms of CPU, see
// docs/decisions/2026-12-15-email-to-app-check.md): match the address to a shelter, check the size, and stream the raw message to the app,
// which parses it, files attachments in the Bills inbox and records a refusal it cannot file. A message the app cannot take is REJECTED, so
// the sender gets a bounce and nothing disappears.

import { intakeAddress } from "../src/lib/bills/email-intake.ts";

// MAX_UPLOAD_BODY_BYTES in src/lib/uploads/limits.ts: the biggest body the app takes. Base64 makes attachments ~4/3 of their size.
export const MAX_RAW_BYTES = 16 * 1024 * 1024;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** shelters.key -> id, by service role. Null when there is no such shelter or the lookup failed. */
export async function shelterIdForKey(env, key, fetchImpl = fetch) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const url = `${env.SUPABASE_URL.replace(/\/$/, "")}/rest/v1/shelters?select=id&key=eq.${encodeURIComponent(key)}&limit=1`;
  const res = await fetchImpl(url, { headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` } });
  if (!res.ok) return null;
  const rows = await res.json();
  const id = rows?.[0]?.id;
  return typeof id === "string" && UUID.test(id) ? id : null;
}

/** A bare bills@ / medical@: the domain's shelter (shelter_hosts). A host mapped to no shelter, or unknown, gives null. */
export async function shelterIdForHost(env, host, fetchImpl = fetch) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const url = `${env.SUPABASE_URL.replace(/\/$/, "")}/rest/v1/shelter_hosts?select=shelter_id&host=eq.${encodeURIComponent(host)}&limit=1`;
  const res = await fetchImpl(url, { headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` } });
  if (!res.ok) return null;
  const id = (await res.json())?.[0]?.shelter_id;
  return typeof id === "string" && UUID.test(id) ? id : null;
}

/** The app's own reason for a 422 (its holding area is full, or out of days); "" for anything else. */
function bounceFrom(status, text) {
  if (status !== 422) return "";
  try {
    const { bounce } = JSON.parse(text);
    return typeof bounce === "string" ? bounce.slice(0, 500) : "";
  } catch {
    return "";
  }
}

/**
 * `serve(request)` is the Worker's own path to the app (the Pi, else a local render). The request carries x-shelter-id itself: the host
 * mapping (worker/shelter.mjs) that normally sets it is not in play for a message that did not arrive over HTTP.
 */
export async function handleBillsEmail(message, env, serve, fetchImpl = fetch) {
  const address = intakeAddress(message.to);
  if (!address) return message.setReject("This address does not take documents.");
  const { kind, key, host } = address;
  const what = kind === "medical" ? "document" : "invoice";
  if (message.rawSize > MAX_RAW_BYTES) return message.setReject(`This email is too large. Please send ${what}s of about 11 MB or less.`);
  const shelterId = await (key ? shelterIdForKey(env, key, fetchImpl) : shelterIdForHost(env, host, fetchImpl)).catch(() => null);
  if (!shelterId) return message.setReject(`No shelter has this ${kind} address.`);
  if (!env.STATUS_ALERT_SITE) return message.setReject("Documents by email are not switched on here.");
  let status = 0;
  let bounce = "";
  try {
    const response = await serve(
      new Request(`${env.STATUS_ALERT_SITE}/api/${kind}/email`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY ?? ""}`,
          "x-shelter-id": shelterId,
          "x-email-from": message.from ?? "",
          "x-email-to": message.to ?? "",
          "content-type": "message/rfc822",
          "content-length": String(message.rawSize),
        },
        // Buffered, not streamed: the request may be replayed against the Pi and then here, and a stream can be read once.
        body: await new Response(message.raw).arrayBuffer(),
      }),
    );
    status = response.status;
    const text = await response.text();
    console.log(`${kind}-email: ${key ?? host} ${status} ${text.slice(0, 200)}`);
    bounce = bounceFrom(status, text);
  } catch (err) {
    console.error(`${kind}-email: ${key ?? host} not delivered: ${err?.message ?? err}`);
  }
  // 2xx covers held as well as filed (#emhld): the app has the file, so the sender is told nothing.
  if (status < 200 || status >= 300) message.setReject(bounce || `The ${what} could not be filed just now. Please send it again in a few minutes.`);
}
