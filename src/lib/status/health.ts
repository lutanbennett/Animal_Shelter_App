import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getAppEnv } from "@/lib/app-env";
import { checkDriveConnection, getDriveClient } from "@/lib/google/drive";
import { migrationDrift } from "@/lib/migration-drift";
import { readAllRows } from "@/lib/residents/paging";
import { loadReleases } from "@/lib/content/releases";
import { createAdminClient } from "@/lib/supabase/admin";
import { appUrl, platformUrl } from "@/lib/site-hosts";
import { renderedBy } from "./runtime";
import { type UpsFacts, askPiAboutUps, judgeUps, notOnPi, readNutVars, unreadableJudgement } from "./ups";
import { sharedFeedFetch } from "./pi-feed";
import { shelterTag } from "./health-feed";
import { askPiAboutJob, BACKUP_SPEC, BACKUP_STATUS_NAME, CLONE_SPEC, MIRROR_DEST_DEFAULT, MIRROR_SPEC, type PiJobFacts, type PiJobJudgement, SPARE_CLONE_STATUS_DEFAULT, notOnPi as piJobNotOnPi, readPiJob } from "./pi-jobs";
import { CRON_STALE_HOURS, DAILY_WORKER_WRITERS, EXPECTED_CRON_JOBS, EXPECTED_WORKER_WRITERS, WORKER_WRITER_RED_AFTER, WORKER_WRITER_STALE_HOURS } from "./scheduled-jobs";
import { type CheckOutcome, type CheckResult, cached, runCheck } from "./run";
import { type CredentialFacts, checkCredentialExpiry } from "./credentials";
import { describeBackupFolder, resolveBackupFolder } from "../../../scripts/lib/backup-folder.mjs";

/**
 * Settings → System status, the health half: one small function per tile,
 * each answering for whatever environment the page is served from. Every
 * one runs through runCheck (timeout, never throws, secrets scrubbed), so
 * a scheduled "alert me" can call them the same way the page does.
 */

/** A trivial round trip slower than this is amber: working, but something is wrong. */
const SLOW_DATABASE_MS = 3_000;

export type DatabaseFacts = { latencyMs: number };

export async function checkDatabase(): Promise<CheckOutcome<DatabaseFacts>> {
  const started = Date.now();
  const { error } = await createAdminClient().from("schema_migrations").select("filename").limit(1);
  const latencyMs = Date.now() - started;
  if (error) return { state: "fail", error: error.message, facts: { latencyMs } };
  return { state: latencyMs > SLOW_DATABASE_MS ? "warn" : "ok", facts: { latencyMs } };
}

export type DriveFacts = { notConnected: boolean };

/** Built on the Settings page's own check (drive-upload-errors), not a second one. */
export async function checkDrive(): Promise<CheckOutcome<DriveFacts>> {
  const result = await checkDriveConnection();
  if (result.ok) return { state: "ok", facts: { notConnected: false } };
  return { state: "fail", error: result.detail, facts: { notConnected: result.notConnected } };
}

export type MigrationFacts = {
  expected: number;
  applied: number;
  unapplied: string[];
  missingFile: string[];
};

/**
 * The migration files this build was made from (next.config.ts writes the
 * list in at build time; a Worker has no folder to read) against the
 * database's schema_migrations — the same comparison as
 * `apply-migrations.mjs --drift`, through the same function. A deploy is
 * built from main, so on the test and live sites this is
 * "in step with main"; on a workstream's dev server it is that branch.
 *
 * A file the database hasn't applied is red: the running code expects a
 * table or column that isn't there. A row with no file is amber: the
 * database is ahead of the code, which is normal on dev while a schema PR
 * waits to merge, and wrong anywhere else.
 */
export async function checkMigrations(): Promise<CheckOutcome<MigrationFacts>> {
  const expected = (process.env.BUILD_MIGRATIONS ?? "").split(",").filter(Boolean);
  if (!expected.length) {
    return { state: "fail", error: "This build carries no list of migration files (BUILD_MIGRATIONS is empty)." };
  }
  let applied: string[];
  try {
    const db = createAdminClient();
    const rows = await readAllRows<{ filename: string }>((from, to) => db.from("schema_migrations").select("filename").order("filename").range(from, to));
    applied = rows.map((row) => row.filename);
  } catch (err) {
    return { state: "fail", error: err instanceof Error ? err.message : String(err) };
  }
  const drift = migrationDrift(applied, expected);
  const facts = { expected: expected.length, applied: applied.length, ...drift };
  if (drift.unapplied.length) {
    return { state: "fail", error: `Not applied to this database: ${drift.unapplied.join(", ")}.`, facts };
  }
  return { state: drift.missingFile.length ? "warn" : "ok", facts };
}

type CloudflareEnvLike = {
  CF_VERSION_METADATA?: { id: string; tag: string; timestamp: string };
  RELEASE_MAIL?: unknown;
  RELEASE_MAIL_ENV?: string;
  RELEASE_MAIL_FROM?: string;
  ORIGIN_HOST?: string;
  ORIGIN_KEY?: string;
  STATUS_READ_TOKEN?: string;
};

/**
 * The Worker's bindings, or null when this page wasn't rendered by the
 * Worker: under `next dev`, or on the Pi (`next start`), neither of which
 * has them.
 */
function workerEnv(): CloudflareEnvLike | null {
  try {
    return getCloudflareContext().env as CloudflareEnvLike;
  } catch {
    return null;
  }
}

export type ReleaseFacts = {
  version: string;
  title: string;
  releasedOn: string;
  /** Lines in `unreleased` this build carries (a test deploy from main has some). */
  unreleased: number;
  /** When this Worker version was uploaded; null off the Worker. */
  deployedAt: string | null;
  /** The Worker version's tag, "v0.6.0" when scripts/deploy.mjs made it. */
  workerTag: string | null;
  /** Rendered by the Worker, or somewhere without its bindings. */
  runtime: "worker" | "elsewhere";
  /**
   * Why the tile is amber, so the page can say which. "untagged": no tag at all,
   * which `wrangler secret put` leaves behind and a deploy around deploy.mjs also
   * leaves behind; this check cannot tell those apart. "other": tagged as a
   * different release, which only a deploy that skipped or half-finished
   * deploy.mjs produces. null when green or off the Worker.
   */
  tagProblem: "untagged" | "other" | null;
};

/**
 * The release this build carries (src/lib/releases.ts, built into .content/) and when
 * the Worker running it was deployed (the version_metadata binding,
 * wrangler.jsonc). Amber when the Worker's tag names a different release:
 * someone deployed without scripts/deploy.mjs, which is what tags it.
 */
export async function checkRelease(): Promise<CheckOutcome<ReleaseFacts>> {
  const meta = workerEnv()?.CF_VERSION_METADATA;
  const { releases, unreleased } = await loadReleases();
  const latestRelease = releases[0];
  const facts: ReleaseFacts = {
    version: latestRelease.version,
    title: latestRelease.title,
    releasedOn: latestRelease.date,
    unreleased: unreleased.length,
    deployedAt: meta?.timestamp ?? null,
    workerTag: meta?.tag || null,
    runtime: meta ? "worker" : "elsewhere",
    tagProblem: null,
  };
  if (meta && meta.tag !== `v${latestRelease.version}`) {
    // An untagged Worker stays amber. Nothing inside the Worker can show that
    // its code IS the release: the version and sha it reports were stamped by
    // whatever build produced it, deploy.mjs or not, so "the code matches" would
    // be inferred from the build vouching for itself. See
    // docs/decisions/2026-10-16-untagged-worker-stays-amber.md.
    if (!meta.tag) {
      facts.tagProblem = "untagged";
      return {
        state: "warn",
        error: `The Worker has no release tag (expected v${latestRelease.version}). A secret set by hand with wrangler does this and is harmless; so does a deploy that skipped scripts/deploy.mjs, and this check cannot tell the two apart.`,
        facts,
      };
    }
    facts.tagProblem = "other";
    return {
      state: "warn",
      error: `The Worker is tagged "${meta.tag}", not v${latestRelease.version}: it was deployed without finishing scripts/deploy.mjs.`,
      facts,
    };
  }
  return { state: "ok", facts };
}

export type ReleaseMailFacts = {
  label: string | null;
  from: string | null;
  /**
   * Where the settings came from. "worker": this page was drawn by the Worker
   * and read its own. "asked": drawn by the Pi, which cannot see them, so it
   * asked the Worker. "unreachable": asked and got no usable answer.
   * "elsewhere": no Worker address to ask (next dev).
   */
  runtime: "worker" | "asked" | "unreachable" | "elsewhere";
};

type MailSettings = { label: string | null; from: string | null; hasBinding: boolean };

/**
 * Mirrors worker/release-mail.mjs's guard: mail goes out only when
 * RELEASE_MAIL_ENV is UAT or Production AND the send_email binding exists.
 * The test environment sets neither on purpose (the dev database never
 * mails), so there it is grey, not red. Names only: the binding is an
 * object, and the From address is a public var.
 */
function judgeReleaseMail(m: MailSettings, runtime: "worker" | "asked"): CheckOutcome<ReleaseMailFacts> {
  const { label } = m;
  const facts: ReleaseMailFacts = { label, from: m.from, runtime };
  if (!label) return { state: "off", facts };
  if (label !== "UAT" && label !== "Production") {
    return { state: "fail", error: `RELEASE_MAIL_ENV is "${label}"; the relay only sends as UAT or Production.`, facts };
  }
  if (!m.hasBinding) {
    return { state: "fail", error: "RELEASE_MAIL_ENV is set but the RELEASE_MAIL send_email binding is missing (wrangler.jsonc).", facts };
  }
  if (!m.from) {
    return { state: "fail", error: "RELEASE_MAIL_FROM is not set, so the relay has no From address.", facts };
  }
  return { state: "ok", facts };
}

/**
 * On production the Pi draws this page and has none of the Worker's settings,
 * so it asks the Worker (GET /api/releases/mail-status, answered before the
 * Pi in worker/index.mjs). Without the question the tile could never answer
 * where it matters.
 */
async function askWorkerAboutMail(url: string): Promise<CheckOutcome<ReleaseMailFacts>> {
  const unreachable = (error: string): CheckOutcome<ReleaseMailFacts> => ({
    state: "warn",
    error,
    facts: { label: null, from: null, runtime: "unreachable" },
  });
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(4_000) });
    if (!res.ok) return unreachable(`The Worker answered ${res.status} at ${url}.`);
    const body = (await res.json()) as { environment?: unknown; from?: unknown; hasBinding?: unknown };
    const judged = judgeReleaseMail(
      {
        label: typeof body.environment === "string" && body.environment ? body.environment : null,
        from: typeof body.from === "string" && body.from ? body.from : null,
        hasBinding: body.hasBinding === true,
      },
      "asked",
    );
    // Off on a live site is a fault to see, not the grey "by design" of the dev database.
    return judged.state === "off" ? { ...judged, state: "warn" } : judged;
  } catch (err) {
    return unreachable(`Could not ask the Worker at ${url}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

export async function checkReleaseMail(): Promise<CheckOutcome<ReleaseMailFacts>> {
  const env = workerEnv();
  if (env) {
    return judgeReleaseMail(
      { label: env.RELEASE_MAIL_ENV || null, from: env.RELEASE_MAIL_FROM || null, hasBinding: !!env.RELEASE_MAIL },
      "worker",
    );
  }
  // The platform host first (#plsso): every deployed environment sets PLATFORM_HOST, so a shelter
  // host going away cannot blind this check. APP_HOST stands in only where none is set (next dev).
  const url = platformUrl("/api/releases/mail-status") ?? appUrl("/api/releases/mail-status");
  if (!url) return { state: "off", facts: { label: null, from: null, runtime: "elsewhere" } };
  return askWorkerAboutMail(url);
}

/** The Pi backs up daily at 03:00: a dump over 2 days old means a night was missed (amber); over 3 days, red. */
const BACKUP_WARN_DAYS = 2;
const BACKUP_FAIL_DAYS = 3;

export type BackupFacts = {
  /** The --env name scripts/backup.mjs files this database's dumps under. */
  env: string;
  newest: { name: string; createdAt: string; ageDays: number } | null;
  count: number;
  /** The Pi job has not written its status file yet, so nothing is known: not the same as "no backup found". */
  notReported?: boolean;
};

/**
 * The newest dump scripts/backup.mjs uploaded for this environment:
 * Backups/lannacare-<env>-<timestamp>.dump.age (age-encrypted) under the Drive root. The Drive
 * file's own creation time is the record of the run, so nothing new had to
 * be stored. Only production is backed up on a schedule
 * (the Pi's cron job, README "Backups"), so elsewhere "none yet" is grey.
 */
export async function checkBackup(): Promise<CheckOutcome<BackupFacts>> {
  const appEnv = getAppEnv();
  const env = appEnv === "dev" ? "test" : appEnv;
  const scheduled = appEnv === "production";
  // #bkloc: on the Pi, the backup job's own status file is the answer, as for the mirror and the clone. It needs no
  // folder setting, so the app can no longer look in a different Drive folder from the one the job uploads to.
  if (scheduled && renderedBy() === "pi") {
    // The running user's home, from node:os imported only here: this branch runs only on the Pi, never on the Worker.
    const home = (await import("node:os")).homedir();
    const path = process.env.BACKUP_STATUS || (home ? `${home}/${BACKUP_STATUS_NAME}` : null);
    if (path) {
      const read = await readPiJob(BACKUP_SPEC, path, null);
      // No Drive look as a second source on the Pi: the app signs in to Drive as the shelter's account and the backups
      // sit in the backup account's folder, so that look cannot find them whatever folder id it is given (#bkloc, measured
      // 2026-12-02). A missing file is "not reported yet" (a neutral state), never "none found".
      return backupOutcome(read, env);
    }
  }
  return lookInDrive(env, scheduled);
}

/** A judged status file, in the tile's own facts. A file without a newest dump keeps its state and error. */
export function backupOutcome(j: PiJobJudgement, env: string, now = Date.now()): CheckOutcome<BackupFacts> {
  const b = j.facts.backup;
  const at = b?.newestAt ? Date.parse(b.newestAt) : NaN;
  const newest = b?.newest && Number.isFinite(at) ? { name: b.newest, createdAt: b.newestAt!, ageDays: Math.max(0, (now - at) / 86_400_000) } : null;
  const facts: BackupFacts = { env: b?.env ?? env, newest, count: b?.count ?? 0, ...(j.facts.unreadable === "missing" ? { notReported: true } : {}) };
  return j.state === "ok" ? { state: "ok", facts } : { state: j.state, error: j.error, facts };
}

/** The old way, kept as the second source (off the Pi, and on it until the job has reported): look in Drive. */
async function lookInDrive(env: string, scheduled: boolean): Promise<CheckOutcome<BackupFacts>> {
  // BACKUP_DRIVE_FOLDER_ID, when set, is the Backups folder itself
  // (scripts/backup.mjs uploads there), outside the photo tree.
  const where = resolveBackupFolder(process.env);
  const backupFolderId = where.folderId;
  const rootId = where.rootId;
  if (where.source === "none") return { state: "fail", error: "This machine was not told where backups are kept (neither BACKUP_DRIVE_FOLDER_ID nor GOOGLE_DRIVE_ROOT_FOLDER_ID is set), so it did not look. That is a settings fault, not a missing backup." };

  const drive = getDriveClient();
  const folder = backupFolderId
    ? { id: backupFolderId }
    : (
        await drive.listFiles({
          q: `'${rootId}' in parents and name = 'Backups' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
          fields: "files(id)",
          pageSize: 1,
        })
      )[0];
  const prefix = `lannacare-${env}-`;
  const dumps = folder
    ? (
        await drive.listFiles({
          q: `'${folder.id}' in parents and name contains '${prefix}' and trashed = false`,
          fields: "files(id, name, createdTime)",
          orderBy: "createdTime desc",
          pageSize: 100,
        })
      ).filter((f) => f.name?.startsWith(prefix) && f.name.endsWith(".dump.age") && f.createdTime)
    : [];

  const top = dumps[0];
  if (!top) {
    return scheduled
      ? { state: "fail", error: `No backup of this database has been found. This machine looked in ${describeBackupFolder(where)}; if the backups are going somewhere else, BACKUP_DRIVE_FOLDER_ID is missing here.`, facts: { env, newest: null, count: 0 } }
      : { state: "off", facts: { env, newest: null, count: 0 } };
  }
  const ageDays = (Date.now() - Date.parse(top.createdTime!)) / 86_400_000;
  const facts = { env, newest: { name: top.name!, createdAt: top.createdTime!, ageDays }, count: dumps.length };
  if (!scheduled) return { state: "ok", facts };
  if (ageDays > BACKUP_FAIL_DAYS) {
    return { state: "fail", error: `The newest backup is ${Math.floor(ageDays)} days old; the daily backup has not run since then.`, facts };
  }
  return { state: ageDays > BACKUP_WARN_DAYS ? "warn" : "ok", facts };
}

export type OriginFacts = { host: string | null; status: number | null; /** This page was drawn by the Pi itself, so it is up. */ drawnByPi?: boolean };

/** Statuses that mean "the Pi isn't there", as worker/index.mjs treats them. */
const ORIGIN_DOWN_STATUSES = new Set([502, 503, 504, 521, 522, 523, 530]);

/**
 * The Raspberry Pi origin (docs/pi-hosting.md). With ORIGIN_HOST empty the
 * Worker renders everything itself, as it always has: grey. Once set, one
 * request to the tunnel with the shared key, as the Worker makes; no
 * answer or a gateway error means visitors are getting the Worker fallback.
 * The host name is shown, the key never is.
 */
export async function checkOrigin(): Promise<CheckOutcome<OriginFacts>> {
  // The Pi renders this page itself and is not given ORIGIN_HOST (the Worker's
  // setting), so an empty host there would read "not in use" exactly when it
  // is. A page drawn by the Pi proves the Pi is serving.
  if (renderedBy() === "pi") return { state: "ok", facts: { host: null, status: null, drawnByPi: true } };
  const env = workerEnv();
  const host = env?.ORIGIN_HOST || process.env.ORIGIN_HOST || "";
  if (!host) return { state: "off", facts: { host: null, status: null } };
  const res = await fetch(`https://${host}/login`, {
    method: "HEAD",
    headers: { "x-origin-key": env?.ORIGIN_KEY ?? process.env.ORIGIN_KEY ?? "" },
    redirect: "manual",
    signal: AbortSignal.timeout(5_000),
  }).catch((err: unknown) => err);
  if (!(res instanceof Response)) {
    const why = res instanceof Error && res.name === "TimeoutError" ? "no answer within 5 seconds" : String(res);
    return { state: "warn", error: `The Pi did not answer (${why}); pages are served from the Worker fallback.`, facts: { host, status: null } };
  }
  if (ORIGIN_DOWN_STATUSES.has(res.status)) {
    return { state: "warn", error: `The Pi's tunnel answered ${res.status}; pages are served from the Worker fallback.`, facts: { host, status: res.status } };
  }
  return { state: "ok", facts: { host, status: res.status } };
}

export type { UpsFacts };

/**
 * The UPS that keeps the Pi and its network path up through a power cut
 * (src/lib/status/ups.ts, #gvnrr). It is on a USB lead to the Pi and read
 * through NUT on 127.0.0.1, so only a page drawn BY THE PI can see it: on the
 * Worker and a laptop it is grey, not red. On the Pi, a NUT that does not
 * answer is amber, because then nothing would shut the Pi down cleanly.
 */
export async function checkUps(): Promise<CheckOutcome<UpsFacts>> {
  if (renderedBy() === "pi") {
    try {
      return judgeUps(await readNutVars());
    } catch (err) {
      return unreadableJudgement(err);
    }
  }
  // The alert run is on the Worker (worker/index.mjs scheduled()), which can
  // never reach NUT. So it asks the Pi: the mirror of askWorkerAboutMail().
  const pi = piFeed();
  if (!pi) return notOnPi();
  return askPiAboutUps(pi.host, pi.originKey, pi.token, pi.fetchImpl);
}

export type { PiJobFacts };

/**
 * The Pi's nightly Drive mirror onto the encrypted USB disk (src/lib/status/pi-jobs.ts,
 * #pimir). Judged by the AGE of its last success, so a disk that is not mounted (no file)
 * or a timer that has stopped (a file that no longer moves) is as loud as a failed run.
 * Grey off the Pi. MIRROR_DEST is the script's own override; unset, the same default.
 */
export async function checkDriveMirror(): Promise<CheckOutcome<PiJobFacts>> {
  if (renderedBy() !== "pi") {
    // #pjmal: off the Pi, ask the Pi's feed (one shared read for all three Pi checks), and turn its shelter tags back
    // into shelter keys, which only a caller holding both the token and the shelters table can do.
    const pi = piFeed();
    if (!pi) return piJobNotOnPi();
    const out = await askPiAboutJob("driveMirror", pi.host, pi.originKey, pi.token, pi.fetchImpl);
    const tagged = out.facts.shelters;
    if (tagged) {
      const { data } = await createAdminClient().from("shelters").select("key");
      const byTag = new Map(await Promise.all((data ?? []).map(async (s) => [await shelterTag(pi.token, s.key as string), s.key as string] as const)));
      out.facts.shelters = Object.fromEntries(Object.entries(tagged).flatMap(([tag, v]) => (byTag.has(tag) ? [[byTag.get(tag)!, v]] : [])));
    }
    return out;
  }
  const dest = process.env.MIRROR_DEST || MIRROR_DEST_DEFAULT;
  return readPiJob(MIRROR_SPEC, `${dest}/_mirror/status.json`, dest);
}

/** The Pi's weekly clone of its NVMe onto the spare USB boot disk, judged the same way. Off the Pi, asked of its feed (#pjmal). */
export async function checkSpareClone(): Promise<CheckOutcome<PiJobFacts>> {
  if (renderedBy() !== "pi") {
    const pi = piFeed();
    return pi ? askPiAboutJob("spareClone", pi.host, pi.originKey, pi.token, pi.fetchImpl) : piJobNotOnPi();
  }
  return readPiJob(CLONE_SPEC, process.env.SPARE_CLONE_STATUS || SPARE_CLONE_STATUS_DEFAULT, null);
}

/**
 * How to reach the Pi's health feed from here, or null when this machine cannot (no ORIGIN_HOST or no
 * STATUS_READ_TOKEN: a laptop, or production until its token is set). Shared by the UPS and both Pi jobs, so one run
 * makes one fetch (pi-feed.ts).
 */
function piFeed(): { host: string; originKey: string; token: string; fetchImpl: typeof fetch } | null {
  const env = workerEnv();
  const host = env?.ORIGIN_HOST || "";
  const token = env?.STATUS_READ_TOKEN || process.env.STATUS_READ_TOKEN || "";
  if (!host || !token) return null;
  return { host, originKey: env?.ORIGIN_KEY ?? process.env.ORIGIN_KEY ?? "", token, fetchImpl: sharedFeedFetch() };
}

export type { CredentialFacts };

/**
 * When each Cloudflare token the app holds dies (src/lib/status/credentials.ts,
 * #cftkx). Asked of Cloudflare with the token itself; only names, statuses and
 * dates come back. Runs on the Worker as well as the Pi, so unlike the UPS it
 * genuinely reaches the alert mail.
 *
 * CREDENTIAL_EXPIRY_SIMULATE_DAYS=<n>, on the dev database only, pretends every
 * held token expires n days from now, so the warn and fail tiles and the alert
 * can be shown without a token that really is about to lapse. The tile says so.
 */
export async function checkCredentials(): Promise<CheckOutcome<CredentialFacts>> {
  const env = workerEnv() as Record<string, string | undefined> | null;
  const read = (name: string) => env?.[name] || process.env[name] || undefined;
  const simulate = process.env.CREDENTIAL_EXPIRY_SIMULATE_DAYS;
  if (simulate && getAppEnv() === "dev" && Number.isFinite(Number(simulate))) {
    const days = Number(simulate);
    const fake = (async () =>
      new Response(JSON.stringify({ success: true, result: { status: "active", expires_on: new Date(Date.now() + days * 86_400_000 + 3_600_000).toISOString() } }))) as typeof fetch;
    const out = await checkCredentialExpiry(read, new Date(), fake);
    return out.state === "ok" || out.state === "off" ? out : { ...out, error: `${out.error} Simulated (CREDENTIAL_EXPIRY_SIMULATE_DAYS).` };
  }
  return checkCredentialExpiry(read);
}

export type CronJobFact = {
  name: string;
  problem: "missing" | "inactive" | "failed" | "neverRun" | "stale" | null;
  lastRanAt: string | null;
  /** pg_cron's return message for the last run (for the purge, its select result); null if it never ran. */
  lastMessage: string | null;
};
export type CronJobsFacts = { jobs: CronJobFact[] };

type WriterRow = {
  job: string;
  last_outcome: "ok" | "skipped" | "failed";
  last_detail: string | null;
  last_ran_at: string;
  fail_runs: number;
};

type CronRow = {
  jobname: string;
  job_exists: boolean;
  active: boolean | null;
  last_status: string | null;
  last_started_at: string | null;
  last_message: string | null;
};

export { EXPECTED_CRON_JOBS, EXPECTED_WORKER_WRITERS };

/**
 * Reads scheduled_job_status (0238). Red: a job that is not installed, is switched off, or whose last
 * run failed. Amber: installed but never run, or last run more than 48 hours ago. A job that ran and
 * deleted nothing is a normal night: only the run's status counts, never its row count.
 */
export async function checkCronJobs(): Promise<CheckOutcome<CronJobsFacts>> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("scheduled_job_status", { p_names: [...EXPECTED_CRON_JOBS] });
  if (error) return { state: "fail", error: error.message };
  const rows = (data ?? []) as CronRow[];
  const writers = await admin.from("scheduled_writer_runs").select("job,last_outcome,last_detail,last_ran_at,fail_runs").in("job", [...EXPECTED_WORKER_WRITERS]);
  if (writers.error) return { state: "fail", error: writers.error.message };
  const writerRows = (writers.data ?? []) as WriterRow[];
  const jobs: CronJobFact[] = EXPECTED_CRON_JOBS.map((name) => {
    const r = rows.find((x) => x.jobname === name);
    const base = { name, lastRanAt: r?.last_started_at ?? null, lastMessage: r?.last_message ?? null };
    if (!r || !r.job_exists) return { ...base, problem: "missing" as const };
    if (r.active === false) return { ...base, problem: "inactive" as const };
    if (!r.last_status) return { ...base, problem: "neverRun" as const };
    if (r.last_status === "failed") return { ...base, problem: "failed" as const };
    const age = r.last_started_at ? Date.now() - Date.parse(r.last_started_at) : Infinity;
    return { ...base, problem: age > CRON_STALE_HOURS * 3_600_000 ? ("stale" as const) : null };
  });
  // Worker-side writers. A job that has never reported is amber, not red: an environment where it is not deployed or
  // not configured must not stay red for ever. A run that reported `skipped` (deliberately not configured) is healthy.
  for (const name of EXPECTED_WORKER_WRITERS) {
    const r = writerRows.find((x) => x.job === name);
    const base = { name, lastRanAt: r?.last_ran_at ?? null, lastMessage: r?.last_detail ?? null };
    if (!r) {
      jobs.push({ ...base, problem: "neverRun" });
      continue;
    }
    if (r.last_outcome === "failed" && r.fail_runs >= WORKER_WRITER_RED_AFTER) {
      jobs.push({ ...base, problem: "failed" });
      continue;
    }
    const age = Date.now() - Date.parse(r.last_ran_at);
    jobs.push({ ...base, problem: age > (DAILY_WORKER_WRITERS.includes(name) ? CRON_STALE_HOURS : WORKER_WRITER_STALE_HOURS) * 3_600_000 ? "stale" : null });
  }
  const facts = { jobs };
  const red = jobs.filter((j) => j.problem === "missing" || j.problem === "inactive" || j.problem === "failed");
  if (red.length) {
    const why = (p: CronJobFact["problem"]) => (p === "missing" ? "not installed" : p === "inactive" ? "switched off" : "last run failed");
    // A Worker writer says what went wrong in its own words (worker/writer-runs.mjs); a pg_cron message is only a select result.
    const detail = (j: CronJobFact) => ((EXPECTED_WORKER_WRITERS as readonly string[]).includes(j.name) && j.lastMessage ? " (" + j.lastMessage + ")" : "");
    return { state: "fail", error: red.map((j) => j.name + ": " + why(j.problem) + detail(j)).join("; "), facts };
  }
  return { state: jobs.some((j) => j.problem) ? "warn" : "ok", facts };
}

/** Database size and open connections (database_health(), 0324) for the health feed; null when unreadable. */
export async function readDatabaseHealth(): Promise<{ sizeBytes: number; connections: number } | null> {
  try {
    const { data, error } = await createAdminClient().rpc("database_health");
    const row = Array.isArray(data) ? data[0] : null;
    if (error || !row) return null;
    return { sizeBytes: Number(row.size_bytes), connections: Number(row.connections) };
  } catch {
    return null;
  }
}

export type HealthReport = {
  cronJobs: CheckResult<CronJobsFacts>;
  database: CheckResult<DatabaseFacts>;
  drive: CheckResult<DriveFacts>;
  migrations: CheckResult<MigrationFacts>;
  release: CheckResult<ReleaseFacts>;
  releaseMail: CheckResult<ReleaseMailFacts>;
  backup: CheckResult<BackupFacts>;
  origin: CheckResult<OriginFacts>;
  ups: CheckResult<UpsFacts>;
  driveMirror: CheckResult<PiJobFacts>;
  spareClone: CheckResult<PiJobFacts>;
  credentials: CheckResult<CredentialFacts>;
};

export type HealthCheckKey = keyof HealthReport;

/**
 * Every health check at once, each on its own clock, fresh. The alert run
 * (src/lib/status/alerts.ts) calls this: it must see now, not the page's
 * minute-old copy.
 */
export async function runHealthChecks(): Promise<HealthReport> {
  const [database, drive, migrations, release, releaseMail, backup, origin, cronJobs, ups, driveMirror, spareClone, credentials] = await Promise.all([
    runCheck(checkDatabase, 5_000),
    runCheck(checkDrive),
    runCheck(checkMigrations, 5_000),
    runCheck(checkRelease),
    runCheck(checkReleaseMail),
    runCheck(checkBackup),
    runCheck(checkOrigin, 6_000),
    runCheck(checkCronJobs, 5_000),
    runCheck(checkUps, 4_000),
    runCheck(checkDriveMirror, 4_000),
    runCheck(checkSpareClone, 4_000),
    runCheck(checkCredentials, 9_000),
  ]);
  return { database, drive, migrations, release, releaseMail, backup, origin, cronJobs, ups, driveMirror, spareClone, credentials };
}

/** The page's view: the same checks, cached for a minute. */
export function getHealthReport(): Promise<HealthReport> {
  return cached("health", runHealthChecks);
}
