// Bills by email (#vmail t3, docs/decisions/2026-12-15-bills-by-email.md): Cloudflare Email Routing hands a message addressed to
// bills.<shelter key>@<domain> to the Worker's email() handler. This does almost nothing on purpose (Workers Free has 10 ms of CPU, see
// docs/decisions/2026-12-15-email-to-app-check.md): match the address to a shelter, check the size, and stream the raw message to the app,
// which parses it, files attachments in the Bills inbox and records a refusal it cannot file. A message the app cannot take is REJECTED, so
// the sender gets a bounce and nothing disappears.

import { shelterKeyFromAddress } from "../src/lib/bills/email-intake.ts";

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

/**
 * `serve(request)` is the Worker's own path to the app (the Pi, else a local render). The request carries x-shelter-id itself: the host
 * mapping (worker/shelter.mjs) that normally sets it is not in play for a message that did not arrive over HTTP.
 */
export async function handleBillsEmail(message, env, serve, fetchImpl = fetch) {
  const key = shelterKeyFromAddress(message.to);
  if (!key) return message.setReject("This address does not take bills.");
  if (message.rawSize > MAX_RAW_BYTES) return message.setReject("This email is too large. Please send invoices of about 11 MB or less.");
  const shelterId = await shelterIdForKey(env, key, fetchImpl).catch(() => null);
  if (!shelterId) return message.setReject("No shelter has this bills address.");
  if (!env.STATUS_ALERT_SITE) return message.setReject("Bills by email is not switched on here.");
  let status = 0;
  try {
    const response = await serve(
      new Request(`${env.STATUS_ALERT_SITE}/api/bills/email`, {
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
    console.log(`bills-email: ${key} ${status} ${(await response.text()).slice(0, 200)}`);
  } catch (err) {
    console.error(`bills-email: ${key} not delivered: ${err?.message ?? err}`);
  }
  if (status < 200 || status >= 300) message.setReject("The invoice could not be filed just now. Please send it again in a few minutes.");
}
