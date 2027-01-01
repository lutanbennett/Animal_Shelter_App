import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getAppEnv } from "@/lib/app-env";
import { shelterNames, shelterNamesOf, shelterMailLogoUrl } from "@/lib/shelter-settings";
import type { ShelterNames } from "@/lib/shelter-names-default";
import { shelterSenderName } from "@/lib/mail-sender";
import { renderMail, MAIL_LOGO_PATH, type MailBlock, type MailRow } from "@/lib/mail-layout";
import { sendMailBatch } from "@/lib/resend-mail";
import { recordMailQuota } from "@/lib/mail-quota";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { createAdminClient } from "@/lib/supabase/admin";
import { type HealthCheckKey, type HealthReport, runHealthChecks } from "./health";
import { type CheckOutcome, redactSecrets } from "./run";
import { redDetail } from "./alert-detail";
import { renderedBy } from "./runtime";
import { type AlertAudience, CHECK_SCOPE, type RunShare, audienceId, openRowsFor, parseShelterRowKey, runMailFor, shelterRowKey } from "./scope";
import { alertEmailsOf } from "@/lib/google/shelter-drive-tokens";
import type { AlertPerson } from "./alert-recipients";
import { platformHost } from "@/lib/site-hosts";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { productAdminEmails } from "../../../worker/product-admins.mjs";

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

type AlertEnv = {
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
 * Why a run on the Pi mails nobody. The Pi serves the pages but sends no alert
 * mail, so this is where the page was drawn, not a fault in the alert
 * path: checkAlerts() ignores runs that say it, and the buttons are off there.
 * Runs recorded before the buttons were off still carry it.
 */
export const PI_NO_MAIL_REASON = "alert mail is off here: not running on the Worker, which holds the mail binding";

/** Plain English names for the mail, from the page's own tile titles. */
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

/**
 * The mail's plain words, per check (#mlpln, replacing #stspl's two-key SHELTER_ADVICE). Held as a full Record, never
 * Partial: a check added to HealthReport does not compile until it has a meaning in both dictionaries
 * (admin.status.alertMail.checks, th.ts is typed against en.ts) and a call to action here. A Partial map is how this
 * rotted the first time: a check with no entry printed nothing at all. Every word is read by someone with no login on
 * the Pi, no Cloudflare account and no deploy, so it names only screens in the app, never a command, and never a role.
 */
type MailWords = Dictionary["admin"]["status"]["alertMail"];
/** Both languages' words, loaded when a mail is built. */
const MAIL_LANGS = ["en", "th"] as const;
type Dicts = Record<(typeof MAIL_LANGS)[number], Dictionary>;

/**
 * The fixed set of calls to action a SHELTER reader is given. `wait` is for a fault that may clear by itself, and says
 * the real interval (ALERT_INTERVAL_MINUTES), which is honest because a recovery mail is sent when it clears. `told` is
 * for a fault only the people who run the system can fix. `reconnectDrive` is the one action that is the shelter's own.
 * Today only `drive` and the shelter half of `driveMirror` are mailed to a shelter (scope.ts CHECK_SCOPE); the other ten
 * are written so a check whose scope moves already says something true.
 */
type MailAction = "told" | "wait" | "reconnectDrive";
const MAIL_ACTION: Record<HealthCheckKey, MailAction> = {
  database: "wait",
  drive: "reconnectDrive",
  migrations: "told",
  release: "told",
  releaseMail: "told",
  backup: "told",
  origin: "wait",
  cronJobs: "told",
  ups: "told",
  driveMirror: "told",
  spareClone: "told",
  credentials: "told",
};

function actionText(words: MailWords, action: MailAction): string {
  if (action === "wait") return words.actions.wait({ minutes: ALERT_INTERVAL_MINUTES });
  return words.actions[action];
}

/** Every check, in the order MAIL_ACTION lists them. */
const CHECK_KEYS = Object.keys(MAIL_ACTION) as HealthCheckKey[];

/** What the PRODUCT ADMINISTRATOR can do about a red platform check, appended to its line in the mail. */
const ADVICE: Partial<Record<HealthCheckKey, string>> = {
  migrations:
    "This environment's database and its build disagree, and the check cannot tell which is behind. Read the build named in the footer of this mail, then: (1) if the line above says files are NOT APPLIED, the database is behind its build, so run node scripts/apply-migrations.mjs --env <this environment> (use --status first); (2) if it says the database holds rows with no file, the build is probably behind (deploy this environment from main: node scripts/deploy.mjs --env <this environment> --plan first) or a migration was renumbered after it was applied (node scripts/apply-migrations.mjs --drift names the renamed file). Never deploy a branch to a shared environment: it leaves this red.",
  credentials:
    "A Cloudflare token the app uses has expired, been cancelled, or lapses within two weeks. The line above names which one (by its setting name, never its value). Make a replacement in the Cloudflare dashboard with the same permissions, put it in the environment's deploy file, and redeploy. The person who runs the deployment keeps the list of which token is which.",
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

/**
 * The product administrators (#stspl): who a PLATFORM red reaches, once, whatever the number of shelters. The same
 * resolver as the trial notice (worker/product-admins.mjs), not a second one.
 */
export async function platformEmails(): Promise<string[]> {
  return productAdminEmails({ base: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", alertsOnly: true });
}

/** #almut: the product administrators with their alert mail switch, for the list on /platform. The caller has checked who asks. */
export async function platformAlertPeople(): Promise<AlertPerson[]> {
  const db = createAdminClient();
  const { data, error } = await db.from("product_admins").select("user_id, gets_alert_mail").order("created_at");
  if (error) throw new Error(`Could not list product administrators: ${error.message}`);
  return Promise.all(
    (data ?? []).map(async (row) => {
      const user = (await db.auth.admin.getUserById(row.user_id as string)).data.user;
      return { userId: row.user_id as string, email: user?.email ?? null, name: (user?.user_metadata?.full_name as string | undefined) ?? null, gets: row.gets_alert_mail !== false };
    }),
  );
}

export async function setPlatformAlertMail(userId: string, on: boolean): Promise<void> {
  const { error } = await createAdminClient().from("product_admins").update({ gets_alert_mail: on }).eq("user_id", userId);
  if (error) throw new Error(`Could not save: ${error.message}`);
}

/** One shelter's id from its key (the mirror names shelters by shelters.key); null when there is none. */
async function shelterIdByKey(key: string): Promise<string | null> {
  const { data } = await createAdminClient().from("shelters").select("id").eq("key", key).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

/**
 * The shelter a shelter-scoped check in this run is about. The run's own request header when it has one (a press on
 * a shelter's System status); otherwise (the Worker cron, which sends none) the fallback shelter, because with no
 * shelter header the Drive check reads the environment's credentials, which are the fallback shelter's
 * (src/lib/google/shelter-drive-decide.ts). Every other shelter's Drive token is checked and mailed per shelter by
 * checkShelterDriveTokens on the same cron.
 */
async function runShelterId(): Promise<string | null> {
  try {
    const acting = await actingShelterId();
    if (acting) return acting;
  } catch {
    /* no request scope */
  }
  const { data } = await createAdminClient().from("shelters").select("id").eq("uses_environment_google", true).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

/** What an alert says; send() draws it on the shared mail layout (#mhtml) under the shelter's own name. */
export type Mail =
  | { subject: string; title: string; blocks: MailBlock[]; button?: { label: string; url: string }; footer?: string }
  /** Other callers (calendar and Drive alerts) still send their own text and html; moving them is not part of #mhtml. */
  | { subject: string; text: string; html: string };


/**
 * One message per address, as release mail does, so no admin sees the
 * others'. Three ways out, each saying what happened to every address:
 *   - the Worker, with STATUS_ALERT_FROM and the Resend key: sent, or skipped
 *     with Resend's reason (the day's limit, say);
 *   - a local dev server on the dev database: printed to the server log and
 *     counted as sent, so the one-mail-per-outage rule can be proved there;
 *   - anywhere else (the Pi, a Worker without those): skipped, with
 *     the reason, never silently.
 *
 * `names` (#g5z6q): the shelter the mail is about. The cron has no request shelter, so a caller that knows which
 * shelter it is mailing passes `shelterNamesOf(id)`. With none, the request's shelter is used (the fallback shelter
 * on the cron), which is right only for a request-reached caller or a platform mail.
 *
 * `shelterId` (#mlogo): the same shelter, for its logo. With none (a platform mail) the product mark is drawn.
 */
export async function send(
  mail: Mail,
  to: string[],
  origin: string,
  names?: ShelterNames,
  shelterId?: string | null,
): Promise<{ sent: string[]; skipped: Skipped[]; note: string | null }> {
  const env = workerEnv();
  const own = names ?? (await shelterNames());
  const site = hostOf(origin, own.shortName);
  const subject = `[${site}] ${mail.subject}`;
  const logoUrl = "blocks" in mail ? await shelterMailLogoUrl(shelterId, `${origin}${MAIL_LOGO_PATH}`) : undefined;
  const rendered = "blocks" in mail ? renderMail({ shelterName: own.displayName, title: mail.title, blocks: mail.blocks, button: mail.button, footer: mail.footer, logoUrl }) : { text: mail.text, html: mail.html };
  const key = process.env.RESEND_API_KEY;
  if (env?.STATUS_ALERT_FROM && key) {
    const sent: string[] = [];
    const skipped: Skipped[] = [];
    // One outside call for the lot (#omail t4): this runs inside the 15-minute Worker run.
    const from = { email: env.STATUS_ALERT_FROM, name: shelterSenderName(own.displayName, "status") };
    const { results, dailyUsed } = await sendMailBatch(key, to.map((address) => ({ from, to: address, subject, text: rendered.text, html: rendered.html })));
    results.forEach((out, i) => {
      if (out.ok) sent.push(to[i]);
      else skipped.push({ address: to[i], reason: redactSecrets(out.reason) });
    });
    await recordMailQuota(dailyUsed);
    // Reaching nobody is what turns the Alerts tile red, so it says why (the day's limit, say).
    return { sent, skipped, note: !sent.length && skipped.length ? `Alert mail reached nobody: ${skipped[0].reason}` : null };
  }
  if (!env && getAppEnv() === "dev") {
    // The From name is logged too (#g5z6q), so which shelter a cron mail names can be read on dev.
    console.log(`status-alerts: [logged, not mailed] to ${to.join(", ")}\nFrom: ${shelterSenderName(own.displayName, "status")}\nSubject: ${subject}\n\n${rendered.text}`);
    return { sent: to, skipped: [], note: "Local dev server: the mail was written to the server log, not sent." };
  }
  const reason = !env
    ? PI_NO_MAIL_REASON
    : "alert mail is off here: no STATUS_ALERT_FROM (wrangler.jsonc) or RESEND_API_KEY secret";
  return { sent: [], skipped: to.map((address) => ({ address, reason })), note: reason };
}

const hostOf = (origin: string, fallback: string) => {
  try {
    return new URL(origin).host || fallback;
  } catch {
    return fallback;
  }
};

/** Who one mail is for (#stspl): the product administrators, or one shelter's admins. */
export type Audience = AlertAudience;

/**
 * One line of a mail: a row that failed or recovered. `key` is the check (for a shelter's half of a `both` check, the
 * check it is half of), which is what the plain words are looked up by; `why` is the check's own machine text, shown
 * below the plain words and always through redactSecrets.
 */
type MailLine = { key: HealthCheckKey; shelterHalf: boolean; why: string | null; failRuns?: number };

/** The tile title, and for one shelter's half of a `both` check, which half. */
const lineTitle = (dicts: Dicts, l: Pick<MailLine, "key" | "shelterHalf">, lang: "en" | "th") => {
  const dict = dicts[lang];
  const title = dict.admin.status.tiles[l.key].title;
  return l.shelterHalf ? `${title} (${dict.admin.status.alertMail.yourShelterCopy})` : title;
};

/** A mail row's check: the row key itself, or the check a shelter's half belongs to. */
const lineOf = (rowKey: string, why: string | null): MailLine => {
  const p = parseShelterRowKey(rowKey);
  return p ? { key: p.key, shelterHalf: true, why } : { key: rowKey as HealthCheckKey, shelterHalf: false, why };
};

/** Where the reader goes to look: the console for the platform, the shelter's own System status for a shelter. */
function statusLink(audience: Audience, origin: string): { url: string; label: string; because: string } {
  if (audience.kind === "platform") {
    const host = platformHost();
    return {
      url: host ? `https://${host}/platform` : `${origin}/platform`,
      label: "Platform console → System health",
      because: "You get this because you are a product administrator: it affects every shelter, so it goes to you once instead of to each shelter's admins.",
    };
  }
  return {
    url: `${origin}/admin/status`,
    label: "Settings → System status",
    because: "You get this because you are an admin of this shelter.",
  };
}

/**
 * What to do, for this audience and language. A shelter gets its fixed call to action (MAIL_ACTION). The product
 * administrator gets ADVICE, verbatim and in English, which is technical on purpose and is for him; the Thai section
 * points back to it rather than translating commands.
 */
function whatToDo(dicts: Dicts, key: HealthCheckKey, audience: Audience, lang: "en" | "th"): string {
  const words = dicts[lang].admin.status.alertMail;
  if (audience.kind === "shelter") return actionText(words, MAIL_ACTION[key]);
  const advice = ADVICE[key];
  if (!advice) return words.platformNoAdvice;
  return lang === "en" ? advice : words.adviceAbove;
}

/**
 * The mail (#mlpln): the plain words first (what it means, what to do), the technical detail below them, then the
 * same plain words in Thai. A mail goes to an address, not a session, so there is no reader's language to look up;
 * both languages in one mail remove the question. The subject stays in English.
 */
export async function buildMail(failed: MailLine[], recovered: MailLine[], audience: Audience, origin: string): Promise<Mail> {
  const dicts = Object.fromEntries(await Promise.all(MAIL_LANGS.map(async (l) => [l, await getDictionary(l)]))) as Dicts;
  const parts: string[] = [];
  if (failed.length) parts.push(`Not working: ${failed.map((l) => lineTitle(dicts, l, "en")).join(", ")}`);
  if (recovered.length) parts.push(`Working again: ${recovered.map((l) => lineTitle(dicts, l, "en")).join(", ")}`);
  const link = statusLink(audience, origin);

  const blocks: MailBlock[] = [];

  for (const lang of MAIL_LANGS) {
    const w = dicts[lang].admin.status.alertMail;
    const meanings: Record<HealthCheckKey, { meaning: string }> = w.checks;
    blocks.push({ kind: "heading", text: w.sectionHeading });
    if (failed.length) {
      const head = lang === "en" ? `${w.notWorking} (red on ${FAIL_RUNS_BEFORE_MAIL} checks in a row)` : w.notWorking;
      blocks.push({ kind: "p", text: `${head}:`, bold: true });
      blocks.push({
        kind: "list",
        items: failed.map((l) => {
          const rows: MailRow[] = [
            { label: w.whatItMeans, value: meanings[l.key].meaning },
            { label: w.whatToDo, value: whatToDo(dicts, l.key, audience, lang) },
          ];
          // The detail is the check's own English text; it is shown once, below the English plain words.
          if (lang === "en") rows.push({ label: w.detail, value: redDetail(redactSecrets(l.why ?? "No reason given."), l.failRuns, ALERT_INTERVAL_MINUTES), small: true });
          return { title: lineTitle(dicts, l, lang), rows };
        }),
      });
    }
    if (recovered.length) {
      blocks.push({ kind: "p", text: `${w.workingAgain}:`, bold: true });
      blocks.push({
        kind: "list",
        items: recovered.map((l) => {
          const rows: MailRow[] = [{ label: w.whatToDo, value: w.recovered }];
          if (lang === "en" && l.why) rows.push({ label: w.detail, value: `last error: ${redactSecrets(l.why)}`, small: true });
          return { title: lineTitle(dicts, l, lang), rows };
        }),
      });
    }
    if (lang === "th" && failed.some((l) => l.why)) blocks.push({ kind: "p", text: w.detailAbove, small: true });
  }

  const build = `Sent by build ${(process.env.BUILD_SHA ?? "unknown").slice(0, 9)} on the ${renderedBy()}, for ${getAppEnv()}.`;
  const tail = `${link.because} ${build} One mail when a check goes red, one when it recovers; nothing in between.`;
  return { subject: parts.join(" · "), title: "System status", blocks, button: { label: link.label, url: link.url }, footer: tail };
}


/** A red row's line. For a shelter's half of the Drive mirror, the reason is the shelter's own copy's age. */
function lineFor(rowKey: string, report: HealthReport, why: string | null): MailLine {
  const p = parseShelterRowKey(rowKey);
  if (p) {
    const s = report.driveMirror.facts?.shelters?.[p.shelterKey];
    const age = s?.ageHours;
    return lineOf(
      rowKey,
      why ?? (age == null ? "Your shelter's Drive has not been copied yet." : `Your shelter's Drive was last copied ${Math.round(age)} hours ago.`),
    );
  }
  const key = rowKey as HealthCheckKey;
  return lineOf(rowKey, why ?? report[key]?.error ?? null);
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

  // One row per check, plus (#stspl) one per shelter for the shelter half of each `both` check: `driveMirror:<key>`.
  // A text key, so status_alert_checks carries it with no new column. A shelter row absent from this run (the feed
  // could not be read) is left as it was, never "recovered" by its absence.
  const mirrorShelters = report.driveMirror.facts?.shelters ?? {};
  const current: { rowKey: string; state: string; error: string | null; red: boolean }[] = [
    ...CHECK_KEYS.map((key) => ({ rowKey: key as string, state: report[key].state, error: report[key].error ?? null, red: isRed(key, report) })),
    ...Object.entries(mirrorShelters).map(([shelterKey, s]) => ({
      rowKey: shelterRowKey("driveMirror", shelterKey),
      state: s.state,
      error: null,
      red: s.state === "fail",
    })),
  ];
  const rows = current.map(({ rowKey, state, error, red }) => {
    const p = prev.get(rowKey);
    const failRuns = red ? (p?.fail_runs ?? 0) + 1 : 0;
    return {
      key: rowKey,
      red,
      failRuns,
      alertedAt: (p?.alerted_at as string | null) ?? null,
      prevError: (p?.error as string | null) ?? null,
      row: {
        check_key: rowKey,
        state,
        error,
        fail_runs: failRuns,
        alerted_at: (p?.alerted_at as string | null) ?? null,
        updated_at: new Date().toISOString(),
      },
    };
  });

  const failedRows = rows.filter((x) => x.failRuns >= FAIL_RUNS_BEFORE_MAIL && !x.alertedAt);
  const recoveredRows = rows.filter((x) => !x.red && x.alertedAt);
  result.failed = failedRows.map((x) => x.key as HealthCheckKey);
  result.recovered = recoveredRows.map((x) => x.key as HealthCheckKey);

  const shares: RunShare[] = [];
  if (failedRows.length || recoveredRows.length) {
    // Route by the split (#stspl): a platform red reaches the product administrators ONCE; a shelter red reaches
    // that shelter's admins. Each audience is mailed separately, and only rows whose mail reached someone close.
    const groups = new Map<string, { id: string; audience: Audience; failed: typeof rows; recovered: typeof rows }>();
    const runShelter = { id: undefined as string | null | undefined };
    for (const [list, which] of [[failedRows, "failed"], [recoveredRows, "recovered"]] as const) {
      for (const x of list) {
        const p = parseShelterRowKey(x.key);
        let audience: Audience;
        if (p) audience = { kind: "shelter", shelterId: await shelterIdByKey(p.shelterKey), shelterKey: p.shelterKey };
        else if (CHECK_SCOPE[x.key as HealthCheckKey].scope === "shelter") {
          if (runShelter.id === undefined) runShelter.id = await runShelterId();
          audience = { kind: "shelter", shelterId: runShelter.id, shelterKey: null };
        } else audience = { kind: "platform" };
        const id = audienceId(audience);
        if (!groups.has(id)) groups.set(id, { id, audience, failed: [], recovered: [] });
        groups.get(id)![which].push(x);
      }
    }
    const notes: string[] = [];
    const now = new Date().toISOString();
    for (const g of groups.values()) {
      let to: string[] = [];
      // #sccs7: what THIS audience's mail did, recorded beside the run's whole, so a shelter's tile reads only its own.
      const notesBefore = notes.length;
      const share = (sent: string[], skipped: Skipped[], note: string | null) =>
        shares.push({ audience: g.id, sent, skipped, note: [...notes.slice(notesBefore), ...(note ? [note] : [])].join("; ") || null });
      const who = g.audience.kind === "platform" ? "the product administrators" : `shelter ${g.audience.shelterKey ?? g.audience.shelterId ?? "(unknown)"}`;
      try {
        if (g.audience.kind === "platform") to = await platformEmails();
        else if (g.audience.shelterId) to = await alertEmailsOf(g.audience.shelterId);
        else notes.push(`${who}: no such shelter, so nobody could be told.`);
      } catch (err) {
        notes.push(redactSecrets(`${who}: ${err instanceof Error ? err.message : String(err)}`));
      }
      if (!to.length) {
        if (!notes.some((n) => n.startsWith(who))) notes.push(`${who}: nobody is set to get alert mail and has an email address, so nobody could be told.`);
        share([], [], null);
        continue;
      }
      const mail = await buildMail(
        g.failed.map((x) => ({ ...lineFor(x.key, report, null), failRuns: x.failRuns })),
        g.recovered.map((x) => lineOf(x.key, x.prevError)),
        g.audience,
        origin,
      );
      // #g5z6q: a shelter's mail carries that shelter's names, read once per audience (the cron has no request shelter).
      // A platform mail keeps the request's names: it is about no one shelter.
      const names = g.audience.kind === "shelter" && g.audience.shelterId ? await shelterNamesOf(g.audience.shelterId) : undefined;
      const out = await send(mail, to, origin, names, g.audience.kind === "shelter" ? g.audience.shelterId : null);
      result.sent.push(...out.sent);
      result.skipped.push(...out.skipped);
      share(out.sent, out.skipped, out.note);
      if (out.note) notes.push(out.note);
      // Only a mail that reached someone closes the loop. One that reached
      // nobody is tried again next run, and the tile shows why it failed.
      if (out.sent.length) {
        for (const x of g.failed) x.row.alerted_at = now;
        for (const x of g.recovered) x.row.alerted_at = null;
      }
    }
    result.note = notes.length ? [...new Set(notes)].join("; ") : null;
  }
  const failed = result.failed;

  const { error: writeError } = await db.from("status_alert_checks").upsert(rows.map((x) => x.row));
  if (writeError) {
    result.note = redactSecrets(`Cannot remember this run: ${writeError.message}`);
    console.error(`status-alerts: ${result.note}`);
    return result;
  }
  try {
    await recordRun(trigger, {
      failing,
      mailed: failed.length || result.recovered.length ? { failed, recovered: result.recovered, audiences: shares } : null,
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
  forShelterId?: string | null,
): Promise<{ sent: string[]; skipped: Skipped[]; note: string | null; runId?: number | null }> {
  // Nothing was tried, so nothing is recorded: a run that cannot mail would become "the last mail".
  if (renderedBy() === "pi") return { sent: [], skipped: [], note: PI_NO_MAIL_REASON };
  // #stspl: the test is pressed on a shelter's System status, so it proves the path to THAT shelter's admins, the
  // audience a shelter red reaches. Platform reds reach the product administrators, whom this button does not mail.
  const shelterId = forShelterId === undefined ? await runShelterId() : forShelterId;
  const to = shelterId ? await alertEmailsOf(shelterId) : [];
  const statusUrl = `${origin}/admin/status`;
  const out = to.length
    ? await send(
        {
          subject: "Test: status alerts reach you",
          title: "A test of the System status alerts",
          blocks: [
            { kind: "p", text: "This is a test of the System status alerts, sent from Settings → System status." },
            { kind: "p", text: `If a health check about this shelter goes red for ${FAIL_RUNS_BEFORE_MAIL} checks in a row (about ${FAIL_RUNS_BEFORE_MAIL * ALERT_INTERVAL_MINUTES} minutes), every admin of this shelter who gets system alerts by email is sent one mail like this, and another when it recovers. Faults in the system itself, which affect every shelter, go to the people who run it instead.` },
          ],
          button: { label: "Settings → System status", url: statusUrl },
        },
        to,
        origin,
        shelterId ? await shelterNamesOf(shelterId) : undefined,
        shelterId,
      )
    : { sent: [], skipped: [], note: "No admin is set to get alert mail and has an email address, so nobody could be told." };
  // #sccs7: the test is one shelter's, so it is recorded as that shelter's share, and no other shelter's tile reads it.
  // With no shelter it is recorded under shelter:unknown, which only the product administrators' view reads.
  const share: RunShare = { audience: audienceId({ kind: "shelter", shelterId, shelterKey: null }), ...out };
  const runId = await recordRun("test", { failing: [], mailed: { audiences: [share] }, ...out });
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
    const { data, error } = await db.from("status_alert_test_requests").select("id, requested_by").eq("status", "pending");
    if (error) return { handled: 0, note: redactSecrets(error.message) };
    let handled = 0;
    for (const { id, requested_by } of data ?? []) {
      const pickedUp = new Date().toISOString();
      try {
        // The cron carries no shelter, so the test goes to the shelter of the admin who pressed it (#stspl).
        const { data: who } = requested_by
          ? await db.from("user_roles").select("shelter_id, roles!inner(is_admin)").eq("user_id", requested_by).eq("roles.is_admin", true).is("archived_at", null).limit(1)
          : { data: null };
        const r = await sendTestAlert(origin, (who?.[0]?.shelter_id as string | undefined) ?? null);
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
  /** Alert rows mailed as red and not yet recovered, only those for this viewer (#sccs7): a check key, or
   *  `driveMirror:<shelters.key>` for one shelter's half. Not every row is a HealthCheckKey. */
  open: string[];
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
 *
 * Read FOR AN AUDIENCE (#sccs7). A shelter's System status sees only the open rows and the mail that were about that
 * shelter (scope.ts: openRowsFor, runMailFor), so its tile neither names platform checks it cannot act on nor turns
 * red, or lists addresses, because the product administrators' mail or another shelter's failed. The product
 * administrators (/platform) see every row and every run whole. The schedule itself is shared, so both see its age.
 */
export async function checkAlerts(view: Audience): Promise<CheckOutcome<AlertFacts>> {
  const scheduledHere = !!workerEnv()?.STATUS_ALERT_SITE;
  const db = createAdminClient();
  const [cron, mail, open, pending] = await Promise.all([
    db.from("status_alert_runs").select("ran_at").eq("trigger", "cron").order("ran_at", { ascending: false }).limit(1),
    db
      .from("status_alert_runs")
      .select("ran_at, trigger, sent, skipped, note, mailed")
      .or("mailed.not.is.null,trigger.eq.test")
      .order("ran_at", { ascending: false })
      .limit(50),
    db.from("status_alert_checks").select("check_key").not("alerted_at", "is", null),
    db
      .from("status_alert_test_requests")
      .select("requested_at, requested_by, requested_by_name")
      .eq("status", "pending")
      .order("requested_at", { ascending: false })
      .limit(1),
  ]);
  const error = cron.error ?? mail.error ?? open.error;
  if (error) return { state: "fail", error: error.message };

  // A run that only says it was pressed on the Pi proves nothing about the
  // mail path (the Pi has no binding), and used to stay "the last mail" until
  // some real alert reached someone.
  const m = (mail.data ?? [])
    .map((r) => {
      const share = runMailFor(
        { sent: r.sent as string[], skipped: r.skipped as Skipped[], note: r.note as string | null, mailed: r.mailed },
        view,
      );
      return share && { ...share, at: r.ran_at as string, trigger: r.trigger as AlertTrigger };
    })
    .find((r) => r && (r.sent.length > 0 || r.note !== PI_NO_MAIL_REASON));
  // A waiting test is one shelter's (the asker's). Hidden from another shelter; shown when its shelter cannot be told.
  let pendingRow = pending.data?.[0];
  if (pendingRow && view.kind === "shelter" && view.shelterId && pendingRow.requested_by) {
    const { data: asker } = await db
      .from("user_roles")
      .select("shelter_id, roles!inner(is_admin)")
      .eq("user_id", pendingRow.requested_by as string)
      .eq("roles.is_admin", true)
      .is("archived_at", null);
    if (asker?.length && !asker.some((r) => r.shelter_id === view.shelterId)) pendingRow = undefined;
  }
  const facts: AlertFacts = {
    scheduledHere,
    lastCronAt: (cron.data?.[0]?.ran_at as string | undefined) ?? null,
    // A failed read of the request table only drops a line; it never breaks the tile.
    pendingTest: pendingRow ? { at: pendingRow.requested_at as string, by: pendingRow.requested_by_name as string | null } : null,
    open: openRowsFor((open.data ?? []).map((r) => r.check_key as string), view),
    lastMail: m ? { at: m.at, trigger: m.trigger, sent: m.sent.length, skipped: m.skipped, note: m.note } : null,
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
