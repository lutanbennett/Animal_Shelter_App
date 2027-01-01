// The two release endpoints, answered by the Worker itself — before the edge
// cache and before the Pi — because the Worker holds the settings that say
// whether this environment announces releases at all (docs/decisions.md,
// "Release notes register"). The mail goes through Resend (src/lib/resend-mail.ts).
//
//   GET  /api/releases/current  → { version } of the build this Worker runs.
//        scripts/deploy.mjs asks before deploying, so after the deploy it
//        knows which releases are new to this site and mails only those.
//
//   GET  /api/releases/mail-status → { environment, from, hasKey, off } so the
//        System status tile can answer on production, where the Pi draws the
//        page and cannot see this Worker's settings. Public on purpose: it
//        holds only the environment label and the From address, both already
//        in wrangler.jsonc in a public repo; never a key or a recipient.
//
//   POST /api/releases/mail     → relays one release email to each address.
//        Bearer-authenticated with the service-role key (deploy.mjs has it
//        and so does this Worker, so no new secret). The caller supplies the
//        subject and body; the environment label and the From address come
//        from this Worker's own vars, so a mail can't claim to be from an
//        environment it wasn't sent by.
//
// The guard: nothing is sent unless RELEASE_MAIL_ENV is exactly "Test",
// "UAT" or "Production" AND the RESEND_API_KEY secret and RELEASE_MAIL_FROM are
// set. `next dev` never reaches this file and the Pi forwards nothing here. A
// disabled relay answers 200 with every address skipped, which deploy.mjs
// prints, so the no-op is visible rather than silent.
//
// One message each so no admin sees the others' addresses, all in one call to
// Resend (inline images cannot be batched). One Resend refuses is skipped with
// the reason and the rest still go.

import { sendMailBatch } from "../src/lib/resend-mail.ts";
import { reportWriterRun } from "./writer-runs.mjs";
import { shelterSenderName, PRODUCT_NAME } from "../src/lib/mail-sender.ts";

const SEND_ENVIRONMENTS = new Set(["Test", "UAT", "Production"]);
const MAX_RECIPIENTS = 50;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

async function sha256(text) {
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
}

/** Constant-time check of the bearer token against the service-role key. */
async function authorised(request, env) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token || !env.SUPABASE_SERVICE_ROLE_KEY) return false;
  const [a, b] = await Promise.all([sha256(token), sha256(env.SUPABASE_SERVICE_ROLE_KEY)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

/** Why this Worker will not send release mail, or null when it will. */
export function releaseMailOffReason(env) {
  const label = env.RELEASE_MAIL_ENV;
  return !SEND_ENVIRONMENTS.has(label)
    ? `RELEASE_MAIL_ENV is ${JSON.stringify(label ?? "")}, not Test, UAT or Production`
    : !env.RESEND_API_KEY
      ? "no RESEND_API_KEY"
      : !env.RELEASE_MAIL_FROM
        ? "no RELEASE_MAIL_FROM"
        : null;
}

const MAX_INLINE_BASE64 = 700_000; // about 512 KB of image

function isInlineImage(i) {
  return (
    !!i &&
    [i.contentId, i.filename, i.type, i.content].every((v) => typeof v === "string" && v) &&
    /^image\//.test(i.type) &&
    i.content.length <= MAX_INLINE_BASE64 &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(i.content)
  );
}

async function relay(request, env) {
  if (!(await authorised(request, env))) return json({ error: "Not authorised." }, 401);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Body must be JSON." }, 400);
  }
  const { subject, text, html, to, inline, senderName } = body ?? {};
  const recipients = Array.isArray(to) ? [...new Set(to.filter((a) => typeof a === "string" && a.includes("@")))] : [];
  if (typeof subject !== "string" || typeof text !== "string" || typeof html !== "string" || !recipients.length) {
    return json({ error: "Need subject, text, html and a non-empty `to`." }, 400);
  }
  if (recipients.length > MAX_RECIPIENTS) return json({ error: `At most ${MAX_RECIPIENTS} recipients.` }, 400);

  // Optional inline images (#rmaud t7): [{contentId, filename, type, content(base64)}].
  const inlineImages = Array.isArray(inline) ? inline : [];
  if (!inlineImages.every(isInlineImage) || inlineImages.length > 3) {
    return json({ error: "inline must be at most 3 images, each with contentId, filename, type image/* and base64 content." }, 400);
  }
  // A shelter's mail names that shelter; the product administrators' (no senderName) is signed by the product.
  const fromName = typeof senderName === "string" && senderName.trim() ? shelterSenderName(senderName) : env.RELEASE_MAIL_SENDER_NAME || PRODUCT_NAME;

  const label = env.RELEASE_MAIL_ENV;
  const off = releaseMailOffReason(env);
  if (off) {
    const reason = `release mail is off in this environment: ${off}`;
    console.log(`release-mail: not sent — ${reason}: ${subject}`);
    return json({ environment: label ?? null, sent: [], skipped: recipients.map((address) => ({ address, reason })) });
  }

  const sent = [];
  const skipped = [];
  const { results, dailyUsed } = await sendMailBatch(
    env.RESEND_API_KEY,
    recipients.map((address) => ({
      from: { email: env.RELEASE_MAIL_FROM, name: fromName },
      to: address,
      subject: `[${label}] ${subject}`,
      text,
      html,
      inline: inlineImages,
    })),
  );
  results.forEach((out, i) => {
    if (out.ok) sent.push(recipients[i]);
    else skipped.push({ address: recipients[i], reason: out.reason });
  });
  if (dailyUsed !== undefined) await reportWriterRun(env, "mail-quota", { outcome: "ok", note: String(dailyUsed) });
  console.log(`release-mail: [${label}] ${subject} — sent ${sent.length}, skipped ${skipped.length}`);
  return json({ environment: label, sent, skipped });
}

/** A Response for the release endpoints, or null for every other request. */
export async function handleReleaseRequest(request, env) {
  const { pathname } = new URL(request.url);
  if (pathname === "/api/releases/current" && request.method === "GET") {
    // Read from the built assets, so the notes are not in this program (scripts/build-content.mjs).
    const res = await env.ASSETS.fetch(new URL("/_content/latest-release.json", "https://assets.local"));
    if (!res.ok) return json({ error: "release version not built" }, 500);
    return json({ version: (await res.json()).version });
  }
  if (pathname === "/api/releases/mail-status" && request.method === "GET") {
    return json({
      environment: env.RELEASE_MAIL_ENV || null,
      from: env.RELEASE_MAIL_FROM || null,
      hasKey: !!env.RESEND_API_KEY,
      off: releaseMailOffReason(env),
    });
  }
  if (pathname === "/api/releases/mail") {
    return request.method === "POST" ? relay(request, env) : json({ error: "POST only." }, 405);
  }
  return null;
}
