import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getAppEnv } from "@/lib/app-env";
import { shelterNames } from "@/lib/shelter-settings";
import { shelterSenderName } from "@/lib/mail-sender";
import en from "@/lib/i18n/dictionaries/en";
import { createAdminClient } from "@/lib/supabase/admin";
import { type HealthCheckKey, type HealthReport, runHealthChecks } from "./health";
import { type CheckOutcome, redactSecrets } from "./run";
import { renderedBy } from "./runtime";

/**
 * "Alert me when a tile goes red": the System status health checks, run on
 * a schedule, mailed to the admins when one turns red and again when it
 * recovers (docs/decisions.md, 2026-09-27, "Status alerts").
 *
 * Where it runs. A Worker cron trigger (wrangler.jsonc, every
 * ALERT_INTERVAL_MINUTES) calls POST /api/status/alerts inside the Worker
 * itself — worker/index.mjs hands the request straight to the Next handler,
 * so the checks run exactly as the page runs them, with the Worker's
 * bindings, and no second copy of them exists. The same function backs the
 * page's "Run the alert check now", so it can be exercised anywhere.
 *
 * What it remembers (0098). status_alert_checks keeps each check's last
 * state and how many runs in a row it has been red; a mail goes out on the
 * FAIL_RUNS_BEFORE_MAIL-th red run, once, and `alerted_at` is set so the
 * next runs stay quiet. The first run that isn't red after that sends the
 * recovery and clears it. Only `fail` counts: `off` is deliberate and
 * `warn` is working. status_alert_runs records every run — the heartbeat
 * the Alerts tile reads, and who each mail reached or skipped.
 *
 * What it cannot do: remember through a database outage, because it
 * remembers in the database. Then it sends nothing (it could send the same
 * mail every run, but also doesn't know who the admins are) and logs why;
 * the Alerts tile shows the gap once the database is back.
 */

export const ALERT_INTERVAL_MINUTES = 15;

/** Red twice in a row before anyone is mailed: one slow answer from Google is not an outage. */
export const FAIL_RUNS_BEFORE_MAIL = 2;

/** A cron run older than this means the schedule has stopped. */
const STALE_AFTER_MS = 3 * ALERT_INTERVAL_MINUTES * 60_000;

const KEEP_RUNS_DAYS = 30;

export type AlertTrigger = "cron" | "manual" | "test";

export type Skipped = { address: string; reason: string };

export type AlertRunResult = {
  /** False when the run could not read or write its memory (the database). */
  remembered: boolean;
  failing: HealthCheckKey[];
  failed: HealthCheckKey[];
  recovered: HealthCheckKey[];
  sent: string[];
  skipped: Skipped[];
  note: string | null;
};

type MailBinding = {
  send(message: {
    from: { email: string; name: string };
    to: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<unknown>;
};

type AlertEnv = {
  STATUS_ALERT_MAIL?: MailBinding;
  STATUS_ALERT_FROM?: string;
  STATUS_ALERT_SITE?: string;
};

/** The Worker's bindings, or null under `next dev` and on the Pi. */
function workerEnv(): AlertEnv | null {
  try {
    return getCloudflareContext().env as AlertEnv;
  } catch {
    return null;
  }
}

/**
 * Why a run on the Pi mails nobody. The Pi serves the pages but holds no mail
 * binding, so this is where the page was drawn, not a fault in the alert
 * path: checkAlerts() ignores runs that say it, and the buttons are off there.
 * Runs recorded before the buttons were off still carry it.
 */
export const PI_NO_MAIL_REASON = "alert mail is off here: not running on the Worker, which holds the mail binding";

/** Plain English names for the mail, from the page's own tile titles. */
const TITLES: Record<HealthCheckKey, string> = {
  database: en.admin.status.tiles.database.title,
  drive: en.admin.status.tiles.drive.title,
  migrations: en.admin.status.tiles.migrations.title,
  release: en.admin.status.tiles.release.title,
  releaseMail: en.admin.status.tiles.releaseMail.title,
  backup: en.admin.status.tiles.backup.title,
  origin: en.admin.status.tiles.origin.title,
  cronJobs: en.admin.status.tiles.cronJobs.title,
  // The run is on the Worker, which cannot reach NUT; checkUps() there asks the
  // Pi's own health feed (docs/decisions/2026-11-29-ups-alert-mail.md).
  ups: en.admin.status.tiles.ups.title,
  // The same is true of the Pi's own two jobs (src/lib/status/pi-jobs.ts): their
  // status files are on the Pi, so on the Worker these are always `off` and the
  // mail never sees them. Home Assistant's feed does (2026-11-29-pi-jobs-status.md).
  driveMirror: en.admin.status.tiles.driveMirror.title,
  spareClone: en.admin.status.tiles.spareClone.title,
  // Unlike the two above, this one runs on the Worker and so does reach the mail
  // (docs/decisions/2026-11-29-credential-expiry-warning.md).
  credentials: en.admin.status.tiles.credentials.title,
};

const CHECK_KEYS = Object.keys(TITLES) as HealthCheckKey[];

/**
 * What counts as red for an alert. Normally only `fail`; the exception is the
 * Pi. Its tile is amber when the Pi is down because every public page still
 * renders from the Worker fallback, but sign-in and saving may not (a write
 * survives only a 530, worker/origin.mjs), and the screen that would say so
 * sits behind a login the Pi's absence breaks. Amber on the page, red here
 * (docs/decisions/2026-10-02-pi-down-alert.md).
 */
const isRed = (key: HealthCheckKey, report: HealthReport) =>
  report[key].state === "fail" || (key === "origin" && report[key].state === "warn");

/** What a person can do about a red check, appended to its line in the mail. */
const ADVICE: Partial<Record<HealthCheckKey, string>> = {
  credentials:
    "A Cloudflare token the app uses has expired, been cancelled, or lapses within two weeks. The line above names which one (by its setting name, never its value). Make a replacement in the Cloudflare dashboard with the same permissions, put it in the environment's deploy file, and redeploy. Which token is which, and what each one is for: Cloudflare API tokens.md on Lutan's Desktop.",
  driveMirror:
    "The second copy of the shelter's Drive, on the encrypted disk at the Pi, has stopped updating. The usual cause is a reboot after which the disk was not unlocked and mounted. First check, on the Pi: systemctl status drive-mirror.service, then whether the encrypted mirror disk is mounted (docs/pi-hosting.md, section Drive mirror).",
  spareClone:
    "The spare boot disk for the Pi is out of date or its last clone failed, so it may not boot if the Pi's own disk dies. First check, on the Pi: scripts/pi/spare-clone.sh status, then systemctl status spare-clone.service.",
  ups:
    "The battery that keeps the Pi up in a power cut is failing or nearly empty. If the mains is on, the battery may need replacing (a lead-acid battery lasts about three years); if the mains is off, expect the Pi to shut itself down soon.",
  cronJobs:
    "A scheduled job is not running or keeps failing. If it is a nightly purge, old assistant requests or donor tax IDs may not be deleted, against what the privacy page promises; if it is label-drafts, Thai label proposals are not appearing. First checks: node scripts/check-scheduled-writers.mjs --env production, then node scripts/check-cron-job.mjs --env production.",
  origin:
    "Public pages still load (the Worker serves them); signing in and saving may be failing. First checks: is the Pi powered and on the network (power, router, cable), then cloudflared on it. The Pi serves production and test, so both are affected. If it cannot be fixed quickly and people cannot sign in, the emergency switch in docs/pi-hosting.md (\"The Pi is sick and nobody can sign in\") gets sign-in back without the Pi.",
};

/**
 * A way to break a check on purpose, so the whole path — two red runs, one
 * mail, quiet runs, a recovery — can be proved without breaking anything
 * real: STATUS_ALERT_SIMULATE_FAIL=drive,backup turns those checks red in
 * the alert run (never on the page). Honoured on the dev database only.
 */
function simulated(report: HealthReport): HealthReport {
  const names = (process.env.STATUS_ALERT_SIMULATE_FAIL ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!names.length || getAppEnv() !== "dev") return report;
  const out = { ...report };
  for (const key of CHECK_KEYS) {
    if (names.includes(key)) {
      out[key] = { ...out[key], state: "fail", error: "Simulated failure (STATUS_ALERT_SIMULATE_FAIL)." } as never;
    }
  }
  return out;
}

/** Every non-archived admin's sign-in email, as release mail finds them. */
export async function adminEmails(): Promise<string[]> {
  const db = createAdminClient();
  const { data, error } = await db
    .from("user_roles")
    .select("user_id, roles!inner(key)")
    .eq("roles.key", "admin")
    .is("archived_at", null);
  if (error) throw new Error(`Could not list admins: ${error.message}`);
  const emails = await Promise.all(
    (data ?? []).map(async ({ user_id }) => (await db.auth.admin.getUserById(user_id as string)).data.user?.email ?? null),
  );
  return [...new Set(emails.filter((e): e is string => !!e))];
}

export type Mail = { subject: string; text: string; html: string };

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * One message per address, as release mail does, so no admin sees the
 * others'. Three ways out, each saying what happened to every address:
 *   - the Worker's STATUS_ALERT_MAIL binding: sent, or skipped with
 *     Cloudflare's reason (an address that isn't a verified destination);
 *   - a local dev server on the dev database: printed to the server log and
 *     counted as sent, so the one-mail-per-outage rule can be proved there;
 *   - anywhere else (the Pi, a Worker without the binding): skipped, with
 *     the reason, never silently.
 */
export async function send(
  mail: Mail,
  to: string[],
  origin: string,
): Promise<{ sent: string[]; skipped: Skipped[]; note: string | null }> {
  const env = workerEnv();
  const site = hostOf(origin, (await shelterNames()).shortName);
  const subject = `[${site}] ${mail.subject}`;
  if (env?.STATUS_ALERT_MAIL && env.STATUS_ALERT_FROM) {
    const sent: string[] = [];
    const skipped: Skipped[] = [];
    for (const address of to) {
      try {
        await env.STATUS_ALERT_MAIL.send({
          from: { email: env.STATUS_ALERT_FROM, name: shelterSenderName((await shelterNames()).displayName, "status") },
          to: address,
          subject,
          text: mail.text,
          html: mail.html,
        });
        sent.push(address);
      } catch (err) {
        const e = err as { code?: string; message?: string };
        skipped.push({ address, reason: redactSecrets(e?.code ?? e?.message ?? String(err)) });
      }
    }
    return { sent, skipped, note: null };
  }
  if (!env && getAppEnv() === "dev") {
    console.log(`status-alerts: [logged, not mailed] to ${to.join(", ")}\nSubject: ${subject}\n\n${mail.text}`);
    return { sent: to, skipped: [], note: "Local dev server: the mail was written to the server log, not sent." };
  }
  const reason = !env
    ? PI_NO_MAIL_REASON
    : "alert mail is off here: no STATUS_ALERT_MAIL binding or STATUS_ALERT_FROM (wrangler.jsonc)";
  return { sent: [], skipped: to.map((address) => ({ address, reason })), note: reason };
}

const hostOf = (origin: string, fallback: string) => {
  try {
    return new URL(origin).host || fallback;
  } catch {
    return fallback;
  }
};

function buildMail(
  report: HealthReport,
  failed: HealthCheckKey[],
  recovered: { key: HealthCheckKey; error: string | null }[],
  origin: string,
): Mail {
  const parts: string[] = [];
  if (failed.length) parts.push(`Not working: ${failed.map((k) => TITLES[k]).join(", ")}`);
  if (recovered.length) parts.push(`Working again: ${recovered.map((r) => TITLES[r.key]).join(", ")}`);
  const statusUrl = `${origin}/admin/status`;

  const text: string[] = [];
  const html: string[] = [];
  if (failed.length) {
    text.push(`Not working (red on ${FAIL_RUNS_BEFORE_MAIL} checks in a row):`);
    html.push(`<p><strong>Not working</strong> (red on ${FAIL_RUNS_BEFORE_MAIL} checks in a row):</p><ul>`);
    for (const key of failed) {
      const why = redactSecrets(report[key].error ?? "No reason given.");
      const advice = ADVICE[key];
      text.push(`  - ${TITLES[key]}: ${why}${advice ? `\n    ${advice}` : ""}`);
      html.push(
        `<li><strong>${escapeHtml(TITLES[key])}</strong>: ${escapeHtml(why)}${advice ? `<br>${escapeHtml(advice)}` : ""}</li>`,
      );
    }
    html.push("</ul>");
  }
  if (recovered.length) {
    if (text.length) text.push("");
    text.push("Working again:");
    html.push("<p><strong>Working again</strong>:</p><ul>");
    for (const { key, error } of recovered) {
      const was = error ? ` (last error: ${redactSecrets(error)})` : "";
      text.push(`  - ${TITLES[key]}${was}`);
      html.push(`<li><strong>${escapeHtml(TITLES[key])}</strong>${escapeHtml(was)}</li>`);
    }
    html.push("</ul>");
  }
  const footer = `Settings → System status: ${statusUrl}\nYou get this because you are an admin. One mail when a check goes red, one when it recovers; nothing in between.`;
  text.push("", footer);
  html.push(
    `<p><a href="${escapeHtml(statusUrl)}">Settings → System status</a></p>`,
    `<p style="color:#666;font-size:12px">You get this because you are an admin. One mail when a check goes red, one when it recovers; nothing in between.</p>`,
  );
  return { subject: parts.join(" · "), text: text.join("\n"), html: html.join("\n") };
}

async function recordRun(
  trigger: AlertTrigger,
  row: { failing: string[]; mailed: object | null; sent: string[]; skipped: Skipped[]; note: string | null },
): Promise<number | null> {
  const db = createAdminClient();
  const { data: made, error } = await db.from("status_alert_runs").insert({ trigger, ...row }).select("id").single();
  if (error) throw new Error(`Could not record the run: ${error.message}`);
  await db
    .from("status_alert_runs")
    .delete()
    .lt("ran_at", new Date(Date.now() - KEEP_RUNS_DAYS * 86_400_000).toISOString());
  return (made?.id as number | undefined) ?? null;
}

/**
 * One alert run: check everything, compare with last time, mail what
 * changed, remember. Never throws — the result says what happened, and a
 * run that cannot remember says that too.
 */
export async function runStatusAlerts(trigger: "cron" | "manual", origin: string): Promise<AlertRunResult> {
  const report = simulated(await runHealthChecks());
  const failing = CHECK_KEYS.filter((k) => isRed(k, report));
  const result: AlertRunResult = { remembered: false, failing, failed: [], recovered: [], sent: [], skipped: [], note: null };

  const db = createAdminClient();
  const { data: prevRows, error: readError } = await db
    .from("status_alert_checks")
    .select("check_key, state, error, fail_runs, alerted_at");
  if (readError) {
    result.note = redactSecrets(`Cannot read the last run's state, so nothing was mailed: ${readError.message}`);
    console.error(`status-alerts: ${result.note}`);
    return result;
  }
  const prev = new Map((prevRows ?? []).map((r) => [r.check_key as string, r]));

  const rows = CHECK_KEYS.map((key) => {
    const r = report[key];
    const p = prev.get(key);
    const failRuns = isRed(key, report) ? (p?.fail_runs ?? 0) + 1 : 0;
    return {
      key,
      failRuns,
      alertedAt: (p?.alerted_at as string | null) ?? null,
      prevError: (p?.error as string | null) ?? null,
      row: {
        check_key: key,
        state: r.state,
        error: r.error ?? null,
        fail_runs: failRuns,
        alerted_at: (p?.alerted_at as string | null) ?? null,
        updated_at: new Date().toISOString(),
      },
    };
  });

  const failed = rows.filter((x) => x.failRuns >= FAIL_RUNS_BEFORE_MAIL && !x.alertedAt).map((x) => x.key);
  const recovered = rows.filter((x) => !isRed(x.key, report) && x.alertedAt);
  result.failed = failed;
  result.recovered = recovered.map((x) => x.key);

  if (failed.length || recovered.length) {
    let to: string[] = [];
    try {
      to = await adminEmails();
    } catch (err) {
      result.note = redactSecrets(err instanceof Error ? err.message : String(err));
    }
    if (to.length) {
      const mail = buildMail(report, failed, recovered.map((x) => ({ key: x.key, error: x.prevError })), origin);
      const out = await send(mail, to, origin);
      result.sent = out.sent;
      result.skipped = out.skipped;
      result.note = out.note;
    } else if (!result.note) {
      result.note = "No admin has an email address, so nobody could be told.";
    }
    // Only a mail that reached someone closes the loop. One that reached
    // nobody is tried again next run, and the tile shows why it failed.
    if (result.sent.length) {
      const now = new Date().toISOString();
      for (const x of rows) {
        if (failed.includes(x.key)) x.row.alerted_at = now;
        if (recovered.some((r) => r.key === x.key)) x.row.alerted_at = null;
      }
    }
  }

  const { error: writeError } = await db.from("status_alert_checks").upsert(rows.map((x) => x.row));
  if (writeError) {
    result.note = redactSecrets(`Cannot remember this run: ${writeError.message}`);
    console.error(`status-alerts: ${result.note}`);
    return result;
  }
  try {
    await recordRun(trigger, {
      failing,
      mailed: failed.length || recovered.length ? { failed, recovered: result.recovered } : null,
      sent: result.sent,
      skipped: result.skipped,
      note: result.note,
    });
  } catch (err) {
    result.note = redactSecrets(err instanceof Error ? err.message : String(err));
    console.error(`status-alerts: ${result.note}`);
    return result;
  }
  result.remembered = true;
  return result;
}

/**
 * "Send a test alert": the same recipients, the same way out, a mail that
 * says it is a test. Changes no check's state; recorded as a 'test' run so
 * the tile can say whether it reached anyone.
 */
export async function sendTestAlert(
  origin: string,
): Promise<{ sent: string[]; skipped: Skipped[]; note: string | null; runId?: number | null }> {
  // Nothing was tried, so nothing is recorded: a run that cannot mail would become "the last mail".
  if (renderedBy() === "pi") return { sent: [], skipped: [], note: PI_NO_MAIL_REASON };
  const to = await adminEmails();
  const statusUrl = `${origin}/admin/status`;
  const out = to.length
    ? await send(
        {
          subject: "Test: status alerts reach you",
          text: `This is a test of the System status alerts, sent from Settings → System status.\nIf a health check goes red for ${FAIL_RUNS_BEFORE_MAIL} checks in a row (about ${FAIL_RUNS_BEFORE_MAIL * ALERT_INTERVAL_MINUTES} minutes), every admin gets one mail like this, and another when it recovers.\n\n${statusUrl}`,
          html: `<p>This is a test of the System status alerts, sent from Settings → System status.</p><p>If a health check goes red for ${FAIL_RUNS_BEFORE_MAIL} checks in a row (about ${FAIL_RUNS_BEFORE_MAIL * ALERT_INTERVAL_MINUTES} minutes), every admin gets one mail like this, and another when it recovers.</p><p><a href="${escapeHtml(statusUrl)}">Settings → System status</a></p>`,
        },
        to,
        origin,
      )
    : { sent: [], skipped: [], note: "No admin has an email address, so nobody could be told." };
  const runId = await recordRun("test", { failing: [], mailed: null, ...out });
  return { ...out, runId };
}

/**
 * The Pi button: ask for a test mail. The Pi cannot send, so this only writes
 * a row (0226); the Worker's next 15-minute run sends it. One pending request
 * at a time (a partial unique index), so a second press is "already asked".
 */
export async function requestTestAlert(by: { id: string | null; name: string | null }): Promise<"requested" | "already"> {
  const { error } = await createAdminClient()
    .from("status_alert_test_requests")
    .insert({ requested_by: by.id, requested_by_name: by.name });
  if (!error) return "requested";
  if (error.code === "23505") return "already";
  throw new Error(`Could not record the request: ${error.message}`);
}

/**
 * Worker cron: send the test for each pending request (at most one exists),
 * exactly as the Worker-drawn button does, and mark it with the run it made.
 * Only the Worker can mail; on the Pi the request is left waiting. Also trims
 * old requests. Never throws.
 */
export async function processTestRequests(origin: string): Promise<{ handled: number; note: string | null }> {
  if (renderedBy() === "pi") return { handled: 0, note: null };
  try {
    const db = createAdminClient();
    await db
      .from("status_alert_test_requests")
      .delete()
      .lt("requested_at", new Date(Date.now() - KEEP_RUNS_DAYS * 86_400_000).toISOString());
    const { data, error } = await db.from("status_alert_test_requests").select("id").eq("status", "pending");
    if (error) return { handled: 0, note: redactSecrets(error.message) };
    let handled = 0;
    for (const { id } of data ?? []) {
      const pickedUp = new Date().toISOString();
      try {
        const r = await sendTestAlert(origin);
        await db
          .from("status_alert_test_requests")
          .update({
            status: r.sent.length ? "sent" : "failed",
            picked_up_at: pickedUp,
            run_id: r.runId ?? null,
            note: r.sent.length ? null : (r.note ?? "The test reached nobody."),
          })
          .eq("id", id);
      } catch (err) {
        await db
          .from("status_alert_test_requests")
          .update({ status: "failed", picked_up_at: pickedUp, note: redactSecrets(err instanceof Error ? err.message : String(err)) })
          .eq("id", id);
      }
      handled++;
    }
    return { handled, note: null };
  } catch (err) {
    return { handled: 0, note: redactSecrets(err instanceof Error ? err.message : String(err)) };
  }
}

export type AlertFacts = {
  /** The Worker runs the schedule here (STATUS_ALERT_SITE is set). */
  scheduledHere: boolean;
  lastCronAt: string | null;
  /** Checks mailed as red and not yet recovered. */
  open: HealthCheckKey[];
  /** The most recent run that tried to mail (an alert or a test). */
  lastMail: { at: string; trigger: AlertTrigger; sent: number; skipped: Skipped[]; note: string | null } | null;
  /** A test mail asked for from a Pi-drawn page and not yet sent. Never turns the tile green. */
  pendingTest: { at: string; by: string | null } | null;
};

/**
 * The Alerts tile. Red when the schedule has stopped or the last mail
 * reached nobody, amber when it reached only some admins — the ways an
 * alert path fails without anyone seeing. Deliberately not one of the
 * checks the run itself alerts on: a stopped schedule can't mail about
 * itself, and a mail that reached nobody can't either.
 */
export async function checkAlerts(): Promise<CheckOutcome<AlertFacts>> {
  const scheduledHere = !!workerEnv()?.STATUS_ALERT_SITE;
  const db = createAdminClient();
  const [cron, mail, open, pending] = await Promise.all([
    db.from("status_alert_runs").select("ran_at").eq("trigger", "cron").order("ran_at", { ascending: false }).limit(1),
    db
      .from("status_alert_runs")
      .select("ran_at, trigger, sent, skipped, note")
      .or("mailed.not.is.null,trigger.eq.test")
      .order("ran_at", { ascending: false })
      .limit(20),
    db.from("status_alert_checks").select("check_key").not("alerted_at", "is", null),
    db
      .from("status_alert_test_requests")
      .select("requested_at, requested_by_name")
      .eq("status", "pending")
      .order("requested_at", { ascending: false })
      .limit(1),
  ]);
  const error = cron.error ?? mail.error ?? open.error;
  if (error) return { state: "fail", error: error.message };

  // A run that only says it was pressed on the Pi proves nothing about the
  // mail path (the Pi has no binding), and used to stay "the last mail" until
  // some real alert reached someone.
  const m = mail.data?.find((r) => (r.sent as string[]).length > 0 || r.note !== PI_NO_MAIL_REASON);
  const facts: AlertFacts = {
    scheduledHere,
    lastCronAt: (cron.data?.[0]?.ran_at as string | undefined) ?? null,
    // A failed read of the request table only drops a line; it never breaks the tile.
    pendingTest: pending.data?.[0]
      ? { at: pending.data[0].requested_at as string, by: pending.data[0].requested_by_name as string | null }
      : null,
    open: (open.data ?? []).map((r) => r.check_key as HealthCheckKey),
    lastMail: m
      ? {
          at: m.ran_at as string,
          trigger: m.trigger as AlertTrigger,
          sent: (m.sent as string[]).length,
          skipped: m.skipped as Skipped[],
          note: m.note as string | null,
        }
      : null,
  };

  if (!facts.lastCronAt) {
    return scheduledHere
      ? { state: "fail", error: "The alert schedule is set up here but has never run.", facts }
      : { state: "off", facts };
  }
  const age = Date.now() - Date.parse(facts.lastCronAt);
  if (age > STALE_AFTER_MS) {
    return {
      state: "fail",
      error: `The alert check last ran ${Math.round(age / 60_000)} minutes ago; it should run every ${ALERT_INTERVAL_MINUTES}.`,
      facts,
    };
  }
  if (facts.lastMail && facts.lastMail.sent === 0) {
    return { state: "fail", error: facts.lastMail.note ?? "The last alert reached nobody.", facts };
  }
  if (facts.lastMail?.skipped.length) {
    return {
      state: "warn",
      error: facts.lastMail.skipped.map((s) => `${s.address}: ${s.reason}`).join("; "),
      facts,
    };
  }
  return { state: "ok", facts };
}
