// The trial soft expiry (#sndpt; docs/decisions/2026-11-29-trial-shelters-wipes.md). Lutan, 2026-11-28: "The 7 day expiry
// should be a soft expiry which emails me to let me know their 7 days is up so that I can discuss with them".
//
// On every cron tick: read the shelters flagged is_trial (an archived shelter, archived_at set, is closed and skipped); any whose trial_ends_at has passed and has not been mailed about
// for THAT end date (shelters.trial_notice_sent_for, 0452) gets one email to each product administrator. Then the date is
// recorded, so it sends once; moving the end date on the console re-arms it. IT DELETES NOTHING and changes nothing else.
//
// IT NEVER SKIPS SILENTLY. #alrth found every scheduled job on UAT doing nothing for weeks because a setting was missing and
// each job reported "skipped" (which counts as healthy). Here:
//   * nothing due           -> "200 none due; N trial(s) open, next ends <date>"  (ok: it says it looked and what it saw)
//   * due and mailed        -> "200 notified ..."
//   * due, mailless here    -> "skipped, none to notify here ..." ONLY where there is neither a RELEASE_MAIL_ENV label nor a
//                              RELEASE_MAIL_FROM (#trxpy). Nothing is recorded as sent.
//   * due and NOT mailed    -> "failed, ..." naming the shelters and why (mail misconfigured, no recipient, send refused). A failed
//                              run is recorded (0408), turns the System status "Scheduled jobs" tile red, and is retried
//                              every tick until it sends.
// It does not depend on STATUS_ALERT_SITE: it reads the database and sends through Resend (src/lib/resend-mail.ts).
// Recipients are the product administrators (product_admins, emails read through the Auth admin API), never a shelter's own
// admins (adminEmailsOf), who are the wrong people for this. The resolver is worker/product-admins.mjs, shared with the status alerts.
import { releaseMailOffReason } from "./release-mail.mjs";
import { sendMailBatch } from "../src/lib/resend-mail.ts";
import { reportWriterRun } from "./writer-runs.mjs";
import { productAdminEmails } from "./product-admins.mjs";
import { renderMail, MAIL_LOGO_PATH } from "../src/lib/mail-layout.ts";

const day = (iso) => String(iso).slice(0, 10);

export async function runTrialNotice(env, { fetchImpl = fetch, mailFetch = fetchImpl, now = new Date() } = {}) {
  const missing = [!env.SUPABASE_URL && "SUPABASE_URL", !env.SUPABASE_SERVICE_ROLE_KEY && "SUPABASE_SERVICE_ROLE_KEY"].filter(Boolean);
  // Without the database nothing can be read, so whether a trial is due is unknown: that is a failure, not a skip.
  if (missing.length) return `trial-expiry: failed, cannot read the trials; not set: ${missing.join(", ")}`;
  const base = env.SUPABASE_URL.replace(/\/$/, "");
  const headers = {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    "content-type": "application/json",
  };
  try {
    const res = await fetchImpl(`${base}/rest/v1/shelters?is_trial=eq.true&archived_at=is.null&select=id,key,name,display_name,trial_ends_at,trial_notice_sent_for&order=trial_ends_at.asc`, { headers });
    if (!res.ok) return `trial-expiry: failed, reading the trials answered ${res.status}`;
    const trials = await res.json();
    const nowMs = now.getTime();
    const due = trials.filter((t) => t.trial_ends_at && Date.parse(t.trial_ends_at) <= nowMs
      && (!t.trial_notice_sent_for || Date.parse(t.trial_notice_sent_for) !== Date.parse(t.trial_ends_at)));
    if (!due.length) {
      const next = trials.find((t) => t.trial_ends_at && Date.parse(t.trial_ends_at) > nowMs);
      const undated = trials.filter((t) => !t.trial_ends_at).length;
      return `trial-expiry: 200 none due; ${trials.length} trial(s) open${next ? `, next ends ${day(next.trial_ends_at)} (${next.key})` : ""}${undated ? `, ${undated} with no end date` : ""}`;
    }
    const keys = due.map((t) => t.key).join(", ");

    // Mailless on purpose (test): no label AND no From address. Half a mail setup, or a mistyped label, is a fault and still fails.
    if (!env.RELEASE_MAIL_ENV && !env.RELEASE_MAIL_FROM) {
      return `trial-expiry: skipped, none to notify here (this environment sends no mail); ${due.length} trial(s) past their end date`;
    }
    const off = releaseMailOffReason(env);
    if (off) return `trial-expiry: failed, ${due.length} trial(s) past their end date NOT notified (${keys}): mail is off here, ${off}`;

    let emails;
    try {
      emails = await productAdminEmails({ base, serviceKey: env.SUPABASE_SERVICE_ROLE_KEY, fetchImpl });
    } catch (err) {
      return `trial-expiry: failed, ${err?.message ?? err}; not notified: ${keys}`;
    }
    if (!emails.length) return `trial-expiry: failed, no product administrator has an email address; not notified: ${keys}`;

    const sentFor = [];
    const problems = [];
    for (const t of due) {
      const mail = trialMail(t, env);
      let ok = 0;
      const from = { email: env.RELEASE_MAIL_FROM, name: env.RELEASE_MAIL_SENDER_NAME || "CooperJaidee" };
      const batch = await sendMailBatch(env.RESEND_API_KEY, emails.map((to) => ({ from, to, ...mail })), { fetchImpl: mailFetch });
      if (batch.dailyUsed !== undefined) await reportWriterRun(env, "mail-quota", { outcome: "ok", note: String(batch.dailyUsed) }, fetchImpl);
      for (const out of batch.results) {
        if (out.ok) ok++;
        // A test login's address can never receive: not a fault of this run, unless nobody else was reached.
        else if (!out.undeliverable) problems.push(`${t.key} to one address: ${out.reason}`);
      }
      if (!ok && !problems.length) problems.push(`${t.key}: no address that can receive mail`);
      if (!ok) continue;
      const mark = await fetchImpl(`${base}/rest/v1/shelters?id=eq.${t.id}&is_trial=eq.true`, {
        method: "PATCH", headers: { ...headers, prefer: "return=minimal" },
        body: JSON.stringify({ trial_notice_sent_for: t.trial_ends_at }),
      });
      if (mark.ok) sentFor.push(t.key);
      else problems.push(`${t.key}: mailed but not recorded (${mark.status}); it will be mailed again next tick`);
    }
    const notSent = due.filter((t) => !sentFor.includes(t.key)).map((t) => t.key);
    if (notSent.length || problems.length) {
      return `trial-expiry: failed, notified ${sentFor.length ? sentFor.join(", ") : "none"}; not notified: ${notSent.join(", ") || "none"}; ${problems.join("; ")}`.slice(0, 480);
    }
    return `trial-expiry: 200 notified ${sentFor.join(", ")} to ${emails.length} product administrator address(es)`;
  } catch (err) {
    return `trial-expiry: failed, ${err?.message ?? err}`;
  }
}

/** The email for one trial whose end date has passed. Plain words; says nothing was deleted and what the three choices are. */
export function trialMail(t, env) {
  const name = t.display_name || t.name;
  const ended = day(t.trial_ends_at);
  const subject = `Trial ended: ${name} (${t.key})`;
  // The shared layout (#mhtml). It goes to the product administrators, so it is signed by the product, not by the trial shelter.
  const origin = env?.STATUS_ALERT_SITE ? String(env.STATUS_ALERT_SITE).replace(/\/$/, "") : null;
  const { html, text } = renderMail({
    shelterName: "CooperJaidee",
    title: `Trial ended: ${name}`,
    blocks: [
      { kind: "p", text: `The trial for ${name} (${t.key}) reached its end date, ${ended}.` },
      { kind: "p", text: "Nothing has been deleted and nothing has changed. The shelter can still sign in and use it.", bold: true },
      { kind: "heading", text: "Your three choices, after you have talked to them" },
      { kind: "list", plain: true, items: [
        { title: "They want to keep it: on the console, Close tab, press Stop the trial, then wipe the sample data", rows: [{ label: "Command", value: `node scripts/trial-wipe.mjs --env <env> --shelter ${t.key} --sample` }, { label: "Their own records", value: "stay", small: true }] },
        { title: "They want longer: on the console, Close tab, move the end date. You will be told again on the new date." },
        { title: "Not interested: wipe everything but the sample so the sandpit is ready for the next shelter, and remove their login", rows: [{ label: "Command", value: `node scripts/trial-wipe.mjs --env <env> --shelter ${t.key} --all-but-sample` }] },
      ] },
      { kind: "p", text: "Each wipe takes an export first and shows every row before it deletes anything.", small: true },
    ],
    logoUrl: origin ? `${origin}${MAIL_LOGO_PATH}` : undefined,
  });
  return { subject: env?.RELEASE_MAIL_ENV ? `[${env.RELEASE_MAIL_ENV}] ${subject}` : subject, text, html };
}
