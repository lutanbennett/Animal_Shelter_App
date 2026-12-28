// Back up one environment's Supabase database into a Cloudflare R2 bucket
// (BACKUP_R2_*), the only off-site copy since #wsadd t9
// (docs/decisions/2026-12-28-backups-r2-only.md). Dumps already in Google Drive
// are left where they are; nothing here reads or removes them. Free-tier Supabase
// projects have no backups of their own (README "Backups"), so this is
// production's only safety net.
//
// EVERY backup is encrypted with age public-key encryption before it is
// uploaded or written anywhere, and there is no plaintext mode. The machine
// running this holds only the recipient's PUBLIC key (BACKUP_AGE_RECIPIENT or
// --age-recipient, an age1... string); the private key is held by the
// administrator on an encrypted USB drive and in their Apple Keychain, and is
// needed only to restore (scripts/decrypt-backup.mjs,
// scripts/restore-rehearsal.mjs, or `age -d`). The dump goes from pg_dump
// straight into memory and out as ciphertext, so no plaintext file ever
// exists on disk.
//
//   node scripts/backup.mjs --env production      # dump, encrypt, upload, prune
//   node scripts/backup.mjs                       # the same against dev/test
//   node scripts/backup.mjs --env production --keep 8
//   node scripts/backup.mjs --env production --keep-days 14
//       # the daily run: remove dumps older than 14 days, but never the newest
//       # five (lib/backup-prune.mjs), and nothing at all unless this run's
//       # upload was confirmed
//   node scripts/backup.mjs --env production --age-recipient age1...
//       # (BACKUP_AGE_RECIPIENT in the env file does the same; several keys
//       # may be given, comma-separated, and any one of them can decrypt)
//   node scripts/backup.mjs --env production --local C:\backups
//       # write the encrypted dump into that folder (outside the repo) and skip
//       # the upload entirely, then name (never delete) dumps there past the newest
//       # three (lib/local-dump-report.mjs)
//   node scripts/backup.mjs --env production --local-copy ~/backups/lannacare
//       # upload to R2 AND keep a copy there; the newest --keep copies
//       # stay and each older one removed is named in the output; the run also
//       # writes ~/backups/status.json beside that folder (--status-file to move
//       # it) for the System status tile (scripts/lib/backup-status.mjs)
//
// What it does, in order, printing the target first:
//   1. `pg_dump -Fc` of the `public`, `private` and `auth` schemas — every
//      record the app owns, the views and functions `private` holds (no rows,
//      but about fifteen `public` views and their policies are built on them,
//      so a dump without it restores the data and breaks the app: found by
//      the restore rehearsal, 2026-10-13), and the accounts that can sign in
//      — over the Supabase
//      session pooler (the direct db.<ref>.supabase.co host is IPv6-only,
//      which this machine's network is not). Live sessions and one-time
//      tokens (auth.refresh_tokens, sessions, mfa_*, one_time_tokens,
//      flow_state) are left out: restoring them would hand whoever holds a
//      stolen backup signed-in sessions, and leaving them out costs nothing
//      on restore. (mfa_* holds the TOTP secrets, so everyone re-enrols their
//      authenticator app after a restore.) Then encrypts it with age.
//   2. Uploads the file as lannacare-<env>-<timestamp>.dump.age to the R2
//      bucket and checks its size.
//   3. Removes dumps for the same environment older than --keep-days, or
//      beyond the newest --keep (default 12). A delete the bucket lock refuses
//      is named and tried again next run. scripts/fetch-backup.mjs brings one back.
//   4. With --local-copy only: removes local copies beyond the newest --keep
//      from that folder, after the upload is confirmed, printing each one.
//      The folder is created 0700 and each dump 0600 (no effect on Windows),
//      and must be outside the repo so nothing the app serves can reach it.
//
// It needs two things the migration runner does not:
//   - pg_dump 17 or newer (the projects run Postgres 17; pg_dump refuses
//     older) — PostgreSQL's command-line tools, found via PG_DUMP, PATH,
//     C:\Program Files\PostgreSQL\<version>\bin or
//     %LOCALAPPDATA%\Programs\PostgreSQL\<version>\bin. README "Backups"
//     says how to get them.
//   - SUPABASE_DB_PASSWORD, the project's database password (Supabase
//     dashboard → Project Settings → Database; resettable there). Lives in
//     .env.deploy.production for production, .env.local for dev. The pooler
//     host and user come from the Management API, so nothing else is
//     needed; SUPABASE_DB_URL overrides the whole connection string if set.
//
// Exit status is non-zero on any failure so Task Scheduler's "last run
// result" (scripts/backup-schedule.ps1) is honest.

import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ENCRYPTED_SUFFIX, encryptBackup, excludeArgs, parseRecipients } from "./lib/backup-crypto.mjs";
import { MIN_KEPT, planPrune } from "./lib/backup-prune.mjs";
import { envFile, loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { bail, ExitRequest, runMain } from "./lib/exit.mjs";
import { insideRepoMessage } from "./lib/outside-repo.mjs";
import { backupStatusPath, writeBackupStatus } from "./lib/backup-status.mjs";
import { r2Config, r2Delete, r2List, r2Put, r2Size } from "./lib/r2.mjs";
import { localDumpReport } from "./lib/local-dump-report.mjs";

// Set once the arguments are read; fail() writes a "failed" status there (#bkloc).
let statusPath = null;
let statusEnv = null;
const startedAt = new Date().toISOString();

async function main() {

const MIN_PG_MAJOR = 17;
const SCHEMAS = ["public", "private", "auth"];

const { name: envName, rest: args } = parseEnvArg(process.argv.slice(2));
// Where the dump may land is settled first, before any environment file, network or database.
const localDir = stringArg("--local");
const copyDir = stringArg("--local-copy");
if (localDir && copyDir) fail("--local (dump only, no upload) and --local-copy (upload and keep a copy) are alternatives.");
// A dump is the whole database; it must not sit anywhere the app could serve.
const refusal = localDir ? insideRepoMessage("--local", localDir) : copyDir ? insideRepoMessage("--local-copy", copyDir) : null;
if (refusal) fail(refusal);

const env = loadEnv(envName);
const projectRef = refOf(env);

// Retention: --keep-days N removes dumps older than N days (never the newest
// MIN_KEPT); --keep N keeps the newest N. Give one; with neither, 12 by count.
const keepDays = args.includes("--keep-days") ? intArg("--keep-days", 0) : undefined;
const keepArg = args.includes("--keep") ? intArg("--keep", 12) : undefined;
if (keepDays !== undefined && keepArg !== undefined) fail("--keep (a count) and --keep-days (an age) are alternatives.");
if (keepDays !== undefined && keepDays < 1) fail("--keep-days must be at least 1.");
const keep = keepDays === undefined ? (keepArg ?? 12) : undefined;
const retention = keepDays !== undefined ? `older than ${keepDays} days (never the newest ${MIN_KEPT})` : `beyond the newest ${keep}`;
if (keep !== undefined && keep < 1) fail("--keep must be at least 1.");
const keepDir = localDir ?? copyDir;
// The status file System status reads (scripts/lib/backup-status.mjs). Not for --local: that run uploads nothing.
statusPath = localDir ? null : backupStatusPath({ statusFile: stringArg("--status-file"), copyDir });
statusEnv = envName;

// Fail before touching the database: an unencrypted backup is not an option.
let recipients;
try {
  recipients = parseRecipients(stringArg("--age-recipient") ?? env.BACKUP_AGE_RECIPIENT);
} catch (e) {
  fail(
    `Backups are always encrypted, and ${e.message}\n` +
      `Set BACKUP_AGE_RECIPIENT in ${envFile(envName)} (or pass --age-recipient) to the administrator's age PUBLIC key. README "Backups" says how it is made.`,
  );
}

// Same rule for R2: missing or half-filled settings fail now, not after the only
// copy of the data has been made.
let r2 = null;
if (!localDir) {
  try {
    r2 = r2Config(env);
  } catch (e) {
    fail(e.message);
  }
  if (!r2) fail(`BACKUP_R2_* is not set in ${envFile(envName)}. README "Backups" says how to set it up (use --local to skip the upload).`);
}

console.log(`Environment: ${envName}  (Supabase project ${projectRef})`);

// --- 1. pg_dump, then encrypt ---------------------------------------------

const pgDump = findPgDump();
const dumpName = `lannacare-${envName}-${timestamp()}${ENCRYPTED_SUFFIX}`;
const outDir = keepDir ?? join(tmpdir(), "lannacare-backup");
mkdirSync(outDir, { recursive: true, mode: 0o700 });
if (copyDir) chmodSync(outDir, 0o700);
const dumpPath = join(outDir, dumpName);

const { dbUrl, password } = await connectionDetails();
console.log(`Dumping schemas ${SCHEMAS.join(", ")} with ${pgDump} (session tables excluded) ...`);
// No --file: the plaintext dump is captured in memory and never written out.
const dump = spawnSync(
  pgDump,
  [
    "--format=custom",
    "--no-password",
    ...SCHEMAS.flatMap((s) => ["--schema", s]),
    ...excludeArgs(),
    `--dbname=${dbUrl}`,
  ],
  {
    stdio: ["ignore", "pipe", "inherit"],
    maxBuffer: 2 * 1024 ** 3,
    env: { ...process.env, PGPASSWORD: password, PGSSLMODE: "require" },
  },
);
if (dump.status !== 0) fail(`pg_dump exited with status ${dump.status ?? dump.signal ?? dump.error?.message}.`);
if (!dump.stdout.subarray(0, 5).equals(Buffer.from("PGDMP"))) fail("pg_dump output is not a custom-format archive; not encrypting it.");

const encrypted = Buffer.from(await encryptBackup(dump.stdout, recipients));
writeFileSync(dumpPath, encrypted, { mode: 0o600 });
if (copyDir) chmodSync(dumpPath, 0o600);
const size = statSync(dumpPath).size;
console.log(`Wrote ${dumpName}, encrypted for ${recipients.length} recipient(s) (${(size / 1024 / 1024).toFixed(2)} MB)`);

if (localDir) {
  console.log(`Kept locally in ${localDir}; not uploaded (--local).`);
  // Report only. The dump is already written, so a report that fails must not fail the backup.
  try {
    for (const line of localDumpReport(localDir, envName)) console.log(line);
  } catch (e) {
    console.warn(`Could not list ${localDir} for older dumps (${e.message}); the backup itself is fine.`);
  }
  bail(0);
}

// --- 2. Upload -------------------------------------------------------------

const prefix = `lannacare-${envName}-`;
await r2Put(r2, dumpName, encrypted);
const stored = await r2Size(r2, dumpName);
if (stored !== size) fail(`R2 reports ${stored} bytes for ${dumpName}, local file is ${size}. Not pruning.`);
console.log(`Uploaded to R2 bucket ${r2.bucket} as ${dumpName}.`);

// --- 3. Prune --------------------------------------------------------------
// Reaching here means the size check above passed: the upload is confirmed.

const names = (await r2List(r2, prefix)).map((o) => o.key);
const plan = planPrune(names, { uploadConfirmed: true, keep, keepDays, now: new Date() });
let refused = 0;
for (const name of plan.remove) {
  try {
    await r2Delete(r2, name);
    console.log(`Removed old R2 backup ${name} (${retention})`);
  } catch (e) {
    refused++;
    console.warn(`Could not remove ${name} from R2 yet (${e.message}); the next run tries again.`);
  }
}
if (plan.remove.length === 0) console.log(`No R2 backups ${retention}; nothing removed.`);
console.log(`R2 backups for ${envName}: ${plan.keep.length + refused} kept.`);
cleanupTemp();
writeBackupStatus(statusPath, { result: "ok", env: envName, newest: dumpName, count: plan.keep.length + refused, startedAt });
if (statusPath) console.log(`Status written to ${statusPath}.`);

// --- 4. Prune the local copies (--local-copy) -------------------------------
// Only reached once the upload is confirmed above, so a failed run never
// removes the copies it might still need. Each removal is printed.

if (copyDir) {
  const names = readdirSync(copyDir).filter((n) => n.startsWith(prefix));
  const local = names.filter((n) => n.endsWith(ENCRYPTED_SUFFIX)).sort((a, b) => b.localeCompare(a));
  const localPlan = planPrune(local, { uploadConfirmed: true, keep, keepDays, now: new Date() });
  for (const old of localPlan.remove) {
    unlinkSync(join(copyDir, old));
    console.log(`Removed old local copy ${old} (${retention}, in ${copyDir})`);
  }
  if (localPlan.remove.length === 0) console.log(`No local copies ${retention}; nothing removed.`);
  console.log(`Local copies kept in ${copyDir}: ${localPlan.keep.length} (newest ${local[0]}).`);
  warnPlaintext(copyDir, names);
}

// --- helpers ---------------------------------------------------------------

function fail(message) {
  console.error(message);
  writeBackupStatus(statusPath, { result: "failed", env: statusEnv, detail: message, startedAt });
  bail(1);
}

/** Name any plaintext dump left over from before encryption; never delete one unasked. */
function warnPlaintext(where, names) {
  const plain = names.filter((n) => n.endsWith(".dump"));
  if (plain.length === 0) return;
  console.warn(`WARNING: ${plain.length} UNENCRYPTED dump(s) still in ${where}; delete them by hand: ${plain.join(", ")}`);
}

function intArg(flag, fallback) {
  const i = args.indexOf(flag);
  if (i < 0) return fallback;
  const n = Number(args[i + 1]);
  if (!Number.isInteger(n)) fail(`${flag} needs a whole number.`);
  return n;
}

function stringArg(flag) {
  const i = args.indexOf(flag);
  if (i < 0) return null;
  if (!args[i + 1]) fail(`${flag} needs a value.`);
  return args[i + 1];
}

function timestamp() {
  // 2026-09-21T0300Z — sortable, no characters R2 or Windows object to.
  return new Date().toISOString().replace(/:(\d\d):\d\d\.\d+Z$/, "$1Z");
}

function cleanupTemp() {
  if (!keepDir && existsSync(dumpPath)) unlinkSync(dumpPath);
}

/**
 * pg_dump from PG_DUMP, then PATH, then the Windows install dirs — the EDB
 * installer's under Program Files and the per-user unzip location README
 * "Backups" describes — newest version first.
 */
function findPgDump() {
  const candidates = [];
  if (process.env.PG_DUMP) candidates.push(process.env.PG_DUMP);
  candidates.push("pg_dump");
  const roots = ["C:\\Program Files\\PostgreSQL"];
  if (process.env.LOCALAPPDATA) roots.push(join(process.env.LOCALAPPDATA, "Programs", "PostgreSQL"));
  for (const pgRoot of roots.filter(existsSync)) {
    for (const v of readdirSync(pgRoot).sort((a, b) => Number(b) - Number(a))) {
      candidates.push(join(pgRoot, v, "bin", "pg_dump.exe"));
    }
  }
  for (const candidate of candidates) {
    const probe = spawnSync(candidate, ["--version"], { encoding: "utf8" });
    if (probe.status !== 0) continue;
    const major = Number(/pg_dump \(PostgreSQL\) (\d+)/.exec(probe.stdout)?.[1]);
    if (major >= MIN_PG_MAJOR) return candidate;
    console.warn(`${candidate} is PostgreSQL ${major}; need ${MIN_PG_MAJOR}+ for these projects.`);
  }
  return fail(
    `pg_dump ${MIN_PG_MAJOR}+ not found. Install PostgreSQL's command-line tools (README "Backups") or set PG_DUMP to the executable.`,
  );
}

/** Session-pooler connection string (port 5432; pg_dump cannot use the 6543 transaction pooler). */
async function connectionDetails() {
  if (env.SUPABASE_DB_URL) {
    const u = new URL(env.SUPABASE_DB_URL);
    const password = decodeURIComponent(u.password);
    u.password = "";
    return { dbUrl: u.toString(), password };
  }
  const password = env.SUPABASE_DB_PASSWORD;
  const token = env.SUPABASE_ACCESS_TOKEN;
  if (!password) {
    fail(
      `SUPABASE_DB_PASSWORD is not set for ${envName} — add the project's database password to ${
        envFile(envName)
      } (or set SUPABASE_DB_URL).`,
    );
  }
  if (!token) fail("SUPABASE_ACCESS_TOKEN is required to look up the pooler host.");
  const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/config/database/pooler`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) fail(`Pooler lookup failed: HTTP ${res.status} ${await res.text()}`);
  const primary = (await res.json()).find((p) => p.database_type === "PRIMARY");
  if (!primary) fail("Pooler lookup returned no PRIMARY database.");
  return {
    dbUrl: `postgresql://${encodeURIComponent(primary.db_user)}@${primary.db_host}:5432/${primary.db_name}`,
    password,
  };
}
}

// An error no fail() caught (an R2 call that threw, say) is a failed run too: say so in the status file.
await runMain(async () => {
  try {
    return await main();
  } catch (e) {
    if (!(e instanceof ExitRequest)) writeBackupStatus(statusPath, { result: "failed", env: statusEnv, detail: e?.message ?? String(e), startedAt });
    throw e;
  }
});
