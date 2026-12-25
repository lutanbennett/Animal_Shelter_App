// Apply supabase/migrations/*.sql to one environment's Supabase project,
// recording each file in a `schema_migrations` table so the database itself
// knows what has been applied — no memory notes, no "did I run 0026?".
//
//   node scripts/apply-migrations.mjs            # apply every unapplied file (dev/test)
//   node scripts/apply-migrations.mjs --env uat           # after the cutover
//   node scripts/apply-migrations.mjs --env production
//   node scripts/apply-migrations.mjs --status   # list applied / pending, change nothing
//   node scripts/apply-migrations.mjs --drift production
//       # diff that database's schema_migrations against the files on
//       # origin/main, both ways; exits 1 if they disagree (same as
//       # `--drift --env production`)
//       # --status also flags an applied file whose SQL no longer matches the checksum recorded when it
//       # was applied (an edit after apply; #mdryr). A row with no checksum (applied before 0518) is not
//       # flagged; it is counted. Report only: nothing is blocked.
//   node scripts/apply-migrations.mjs --backfill-checksums
//       # stamp every row that has no checksum from the file's CURRENT SQL (origin/main's copy, else this
//       # checkout's). Run once per environment after 0518. It trusts the files as they are now, so an edit
//       # made before this run is blessed, not caught.
//   node scripts/apply-migrations.mjs --rerecord-checksum 0544_x.sql
//       # dev (test) only: overwrite the recorded checksum of ONE applied file with the checksum of its
//       # current SQL (origin/main's copy, else this checkout's), printing old and new. It runs no SQL from
//       # the file, so only use it after confirming the database already holds what the edit added. It
//       # silences the EDITED AFTER APPLY warning for that file. Refuses production/uat and a file not applied.
//   node scripts/apply-migrations.mjs --dry-run  # run pending files inside begin…rollback
//   node scripts/apply-migrations.mjs --upto 0180_x.sql
//       # apply pending files in order and stop AFTER that one; the rest are
//       # listed as deliberately left. For a file whose header says to apply it
//       # only once the new app is live. Refuses a name that is not pending.
//   node scripts/apply-migrations.mjs --all-history --env production
//       # build a FRESH project from 0001. Skips the grants check for files
//       # numbered 0077 and below only (they predate the 2026-09-24 grants
//       # rule; 0077 is the catch-up grant) — everything after is still checked.
//       # Whether those early objects end up with the right grants is NOT
//       # verified by this (docs/decisions/2026-10-22-all-history-flag.md).
//   node scripts/apply-migrations.mjs --forget 0302_old_name.sql
//       # dev (test) only: delete ONE schema_migrations row whose file is not on origin/main
//       # (a migration applied under a number and renumbered before merge). Refuses production/uat,
//       # a name with a file on origin/main, and a name that is not recorded. Touches nothing else.
//   node scripts/apply-migrations.mjs --baseline 0027_prescriptions.sql
//       # mark every file up to and including that one as applied WITHOUT
//       # running it — for a database that was migrated by hand before this
//       # script existed (the dev project, as of 2026-09-20)
//
// Each file runs in its own transaction together with its schema_migrations
// insert, so a failing file leaves nothing behind and the run stops there;
// fix the file and re-run. Files are applied in filename order and must
// never be edited once applied — write a new one. Pending files must pass
// check-migration-grants before any is applied (a dry-run reports and goes on).
//
// Two lists of files matter, and they are not the same thing. The working
// tree's supabase/migrations/ is what gets *applied*; the files on
// origin/main are what a database *should* hold, because schema reaches main
// before any database (CLAUDE.md, "Database migrations"). --status and
// --drift report against origin/main so a feature branch's own files can't
// hide a gap — that was the bug: 0069 sat on production with no file on
// main, and --status said "0 pending" throughout (decisions.md 2026-09-22).
// For the same reason uat and production refuse to write from a checkout
// whose migration files differ from origin/main's in any way, before any
// environment file is read or any database is reached. There is no flag
// that overrides it; merge the migration first.
//
// There's no psql or Supabase CLI link on the dev machine; the SQL goes to
// the Management API's query endpoint with the personal access token in
// SUPABASE_ACCESS_TOKEN (which must be able to see every project it targets).
// The project comes from NEXT_PUBLIC_SUPABASE_URL of the chosen environment
// (scripts/lib/env.mjs: .env.local for test, .env.deploy.uat or
// .env.deploy.production layered on top for the other two). The target's
// project ref is printed before anything runs — and nothing else about the
// connection, since this output gets pasted into PRs and chat.

import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ENVIRONMENTS, SITE_ORIGINS, loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { MIGRATION_NAME, MIGRATIONS_DIR, checksumReport, migrationChecksum, parseLsTree, planRerecord } from "./lib/migrations.mjs";
import { gitHashes } from "./lib/git-hashes.mjs";
import { consumerReport, liveRelease } from "./lib/migration-consumers.mjs";
// Shared with Settings → System status, so the page and --drift agree.
import { migrationDrift, renumberedRows } from "../src/lib/migration-drift.ts";
import { bail, runMain } from "./lib/exit.mjs";

async function main() {

// `--drift <env>` is shorthand for `--drift --env <env>`.
const argv = process.argv.slice(2);
{
  const i = argv.indexOf("--drift");
  if (i >= 0 && ENVIRONMENTS.includes(argv[i + 1])) {
    if (argv.includes("--env")) {
      console.error("Give the environment once: --drift <env> or --drift --env <env>, not both.");
      bail(2);
    }
    argv.splice(i + 1, 1, "--env", argv[i + 1]);
  }
}
const { name: envName, rest: args } = parseEnvArg(argv);

const statusOnly = args.includes("--status");
const drift = args.includes("--drift");
const dryRun = args.includes("--dry-run");
const allHistory = args.includes("--all-history");
// Same cut-off as LAST_EXEMPT in check-migration-grants.mjs; keep the two in step.
const GRANTS_RULE_STARTS_AFTER = 77;
if (allHistory && (statusOnly || drift || args.includes("--baseline"))) {
  console.error("--all-history goes with an apply or --dry-run, not --status, --drift or --baseline.");
  bail(2);
}
const baselineIndex = args.indexOf("--baseline");
const baseline = baselineIndex >= 0 ? args[baselineIndex + 1] : null;
if (baselineIndex >= 0 && !baseline) {
  console.error("--baseline needs a migration filename, e.g. --baseline 0027_prescriptions.sql");
  bail(2);
}
const uptoIndex = args.indexOf("--upto");
const upto = uptoIndex >= 0 ? args[uptoIndex + 1] : null;
if (uptoIndex >= 0 && (!upto || upto.startsWith("--"))) {
  console.error("--upto needs a migration filename, e.g. --upto 0180_something.sql");
  bail(2);
}
const forgetIndex = args.indexOf("--forget");
const forget = forgetIndex >= 0 ? args[forgetIndex + 1] : null;
if (forgetIndex >= 0 && (!forget || forget.startsWith("--"))) {
  console.error("--forget needs a migration filename, e.g. --forget 0302_old_name.sql");
  bail(2);
}
if (forget && (statusOnly || drift || dryRun || allHistory || baseline || upto)) {
  console.error("--forget stands alone: give it no other mode flag.");
  bail(2);
}
if (forget && envName !== "test") {
  console.error(`--forget is for the dev database only (--env test); refusing ${envName}. Nothing was sent to any database.`);
  bail(2);
}
const rerecordIndex = args.indexOf("--rerecord-checksum");
const rerecord = rerecordIndex >= 0 ? args[rerecordIndex + 1] : null;
if (rerecordIndex >= 0 && (!rerecord || rerecord.startsWith("--"))) {
  console.error("--rerecord-checksum needs a migration filename, e.g. --rerecord-checksum 0544_something.sql");
  bail(2);
}
if (rerecord && (statusOnly || drift || dryRun || allHistory || baseline || upto || forget || args.includes("--is-applied") || args.includes("--backfill-checksums"))) {
  console.error("--rerecord-checksum stands alone: give it no other mode flag.");
  bail(2);
}
if (rerecord && envName !== "test") {
  console.error(`--rerecord-checksum is for the dev database only (--env test); refusing ${envName}. Nothing was sent to any database.`);
  bail(2);
}
const isAppliedIndex = args.indexOf("--is-applied");
const isApplied = isAppliedIndex >= 0 ? args[isAppliedIndex + 1] : null;
if (isAppliedIndex >= 0 && (!isApplied || isApplied.startsWith("--"))) {
  console.error("--is-applied needs a migration filename, e.g. --is-applied 0365_something.sql");
  bail(2);
}
const backfill = args.includes("--backfill-checksums");
if (backfill && (statusOnly || drift || dryRun || allHistory || baseline || upto || forget)) {
  console.error("--backfill-checksums stands alone: give it no other mode flag.");
  bail(2);
}
const readOnly = statusOnly || drift || isAppliedIndex >= 0;
if (upto && (readOnly || baseline)) {
  console.error("--upto goes with an apply or --dry-run, not --status, --drift or --baseline.");
  bail(2);
}
// Environments where a database write is something the shelter lives with.
const GUARDED = envName === "uat" || envName === "production";

function git(gitArgs) {
  const r = spawnSync("git", gitArgs, { encoding: "utf8" });
  return { ok: r.status === 0, out: (r.stdout ?? "").trim(), err: (r.stderr ?? "").trim() };
}

const files = readdirSync(MIGRATIONS_DIR)
  .filter((name) => MIGRATION_NAME.test(name))
  .sort();

// The files on origin/main, name → blob id, fetched fresh. A failed fetch is
// fatal only where it decides a write; a report says how old its reference is.
const fetched = git(["fetch", "origin", "main", "--quiet"]);
const mainTree = git(["ls-tree", "origin/main", `${MIGRATIONS_DIR}/`]);
if (!mainTree.ok) {
  console.error(`Could not read origin/main: ${mainTree.err || "git ls-tree failed"}`);
  bail(2);
}
const mainBlobs = parseLsTree(mainTree.out);
const mainFiles = [...mainBlobs.keys()].sort();
const mainSha = git(["rev-parse", "--short", "origin/main"]).out;

if (GUARDED && !readOnly) {
  // Every file here must be on origin/main with the same content, and every
  // file on origin/main must be here: anything else is applying schema that
  // main doesn't have, or skipping schema it does.
  const problems = [];
  if (!fetched.ok) problems.push(`could not fetch origin/main (${fetched.err || "git fetch failed"}), so what main holds is unknown`);
  const { hashes, error: hashError } = gitHashes(files.map((name) => `${MIGRATIONS_DIR}/${name}`));
  if (hashError) {
    console.error(`apply-migrations: git could not hash the migration files here (${hashError}), so they cannot be compared with origin/main. Nothing was read from or sent to any database.`);
    bail(2);
  }
  files.forEach((name, i) => {
    if (!mainBlobs.has(name)) problems.push(`${name} is not on origin/main`);
    else if (mainBlobs.get(name) !== hashes[i]) problems.push(`${name} differs from origin/main's copy`);
  });
  for (const name of mainFiles) {
    if (!files.includes(name)) problems.push(`${name} is on origin/main but not in this checkout — sync first`);
  }
  if (problems.length) {
    const what = dryRun ? "dry-runs" : baseline ? "records" : "applies";
    console.error(
      `apply-migrations: ${envName} ${what} migrations only from a checkout whose ${MIGRATIONS_DIR}/ matches origin/main (${mainSha}):\n  - ` +
        problems.join("\n  - ") +
        "\nSchema reaches main before any database. Merge the migration's PR, then run this from the main checkout." +
        "\nNothing was read from or sent to any database.",
    );
    bail(2);
  }
}

if (envName === "test" && !readOnly) {
  // Dev is where schema-first work is applied before it merges, so the full
  // guard would forbid the normal flow. The narrower rule: a file that is not
  // on origin/main must be new on this branch. One already in the merge-base
  // but gone from main is a merged migration under an old name, and applying
  // it re-inserts a ledger row main has deleted.
  const base = git(["merge-base", "HEAD", "origin/main"]);
  if (!fetched.ok || !base.ok) {
    console.error("apply-migrations: test needs origin/main and a merge-base to tell stale files from new ones; could not get them. Nothing was sent to any database.");
    bail(2);
  }
  const baseBlobs = parseLsTree(git(["ls-tree", base.out, `${MIGRATIONS_DIR}/`]).out);
  const stale = files.filter((name) => !mainBlobs.has(name) && baseBlobs.has(name));
  if (stale.length) {
    console.error(
      "apply-migrations: test refuses files that were merged and have since been renamed or removed on origin/main (this checkout is stale):\n  - " +
        stale.join("\n  - ") +
        "\nRun worktree.mjs sync, or apply from a current checkout. Nothing was sent to any database.",
    );
    bail(2);
  }
}

const env = loadEnv(envName);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const token = env.SUPABASE_ACCESS_TOKEN;
if (!url || !token) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_ACCESS_TOKEN are required.");
  bail(2);
}
const projectRef = refOf(env);

async function query(sql) {
  const res = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: sql }),
    },
  );
  const text = await res.text();
  if (!res.ok) {
    let message = text;
    try {
      message = JSON.parse(text).message ?? text;
    } catch {
      // not JSON — keep the raw body
    }
    throw new Error(message);
  }
  return text ? JSON.parse(text) : [];
}

// Postgres dollar-quoting keeps the file contents out of the SQL literal.
function literal(value) {
  return `$mig$${value}$mig$`;
}

console.log(`Environment: ${envName} — project ${projectRef}`);

// A report changes nothing, not even by creating the table it reads.
let hasTable = true;
if (readOnly) {
  [{ exists: hasTable }] = await query(
    "select to_regclass('public.schema_migrations') is not null as exists",
  );
  if (!hasTable) console.log("No schema_migrations table here — nothing has been applied by this script.");
} else {
  await query(`
    create table if not exists schema_migrations (
      filename text primary key,
      applied_at timestamptz not null default now()
    );
    alter table schema_migrations enable row level security;
  `);
}

// schema_migrations.checksum arrives with 0518; before that file is applied the column is absent and nothing is recorded.
async function columnExists() {
  if (!hasTable) return false;
  const [{ exists }] = await query(
    "select exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'schema_migrations' and column_name = 'checksum') as exists",
  );
  return exists;
}
let hasChecksum = await columnExists();

// The SQL a recorded checksum should match: origin/main's copy, else this checkout's (a schema-first file not merged yet).
// One git process for every blob (519 separate `git show` calls took minutes on Windows).
let mainSqlByName = null;
function loadMainSql() {
  mainSqlByName = new Map();
  const r = spawnSync("git", ["cat-file", "--batch"], {
    input: mainFiles.map((n) => `${mainBlobs.get(n)}\n`).join(""),
    maxBuffer: 512 * 1024 * 1024,
  });
  if (r.status !== 0) return;
  const buf = r.stdout;
  let at = 0;
  for (const name of mainFiles) {
    const eol = buf.indexOf(10, at);
    const [, type, size] = buf.toString("utf8", at, eol).split(" ");
    if (type !== "blob") return;
    const end = eol + 1 + Number(size);
    mainSqlByName.set(name, buf.toString("utf8", eol + 1, end));
    at = end + 1;
  }
}
function currentSql(name) {
  if (mainBlobs.has(name)) {
    if (!mainSqlByName) loadMainSql();
    if (mainSqlByName.has(name)) return mainSqlByName.get(name);
  }
  return files.includes(name) ? readFileSync(join(MIGRATIONS_DIR, name), "utf8") : null;
}
const checksumRows = hasChecksum ? await query("select filename, checksum from schema_migrations order by filename") : [];

function checksumSection() {
  if (!hasChecksum) {
    console.log("Checksums: this database has no checksum column yet (migration 0518 is pending), so edits to applied files cannot be detected here.");
    return;
  }
  const { edited, unrecorded } = checksumReport(checksumRows, currentSql);
  if (edited.length) {
    console.log(`EDITED AFTER APPLY: ${edited.length} applied file(s) no longer match the checksum recorded when they were applied:`);
    for (const name of edited) console.log(`    ${name}`);
    console.log(
      "  Applied files are never edited. Put the file back to what was applied (git log -p on it shows the edit), and put any real change in a NEW migration.\n" +
        "  If the edit was a deliberate no-op (a comment) and is already on main, nobody needs to act; say so in the PR that made it.",
    );
  } else {
    console.log("Checksums: every applied file with a recorded checksum still matches.");
  }
  if (unrecorded.length) {
    console.log(`  ${unrecorded.length} applied row(s) have no checksum (applied before 0518), so they cannot be checked. Record them once with: node scripts/apply-migrations.mjs --backfill-checksums`);
  }
}

const applied = new Set(
  hasTable
    ? (await query("select filename from schema_migrations order by filename")).map((row) => row.filename)
    : [],
);

/**
 * Both halves of the gap between this database and origin/main. Names only —
 * this is what gets pasted into chat and PRs.
 */
function driftReport() {
  const { unapplied, missingFile } = migrationDrift(applied, mainFiles);
  const stale = fetched.ok ? "" : " (as of the last fetch — git fetch failed just now)";
  console.log(`Against origin/main ${mainSha}${stale}: ${mainFiles.length} file(s), ${applied.size} applied row(s).`);
  console.log(`  On origin/main, not applied here: ${unapplied.length}`);
  for (const name of unapplied) console.log(`    ${name}`);
  console.log(`  Applied here, no file on origin/main: ${missingFile.length}`);
  for (const name of missingFile) console.log(`    ${name}`);
  // A renumbered file leaves its old name recorded beside the new one; say so, and how to clear it.
  for (const { row, file } of renumberedRows(missingFile, mainFiles, applied)) {
    console.log(
      `    ↳ ${row} names no file, and exactly one applied file shares its name: ${file}. That is a name match only;\n` +
        `      schema_migrations stores a filename and a time, never the SQL, so nobody compared the two bodies.\n` +
        `      Before clearing, confirm ${row} is not the name of a different migration (git log --follow, or the PR that renumbered it).\n` +
        `      Clear the old row on dev with: node scripts/apply-migrations.mjs --forget ${row}`,
    );
  }
  return { unapplied, missingFile };
}

if (isApplied) {
  // Read-only question for check-migration-numbers.mjs: is this exact filename recorded in this database?
  console.log(applied.has(isApplied) ? "applied" : "not applied");
  bail(applied.has(isApplied) ? 0 : 1);
}

if (drift) {
  const { unapplied, missingFile } = driftReport();
  const gaps = unapplied.length + missingFile.length;
  if (unapplied.length && !missingFile.length) {
    console.log(
      "  Expected if a release staged these on purpose (apply-migrations --upto left them waiting for the new app).\n" +
        "  A fault only if nobody meant to leave them: check the release record in docs/releases/.",
    );
  }
  console.log(gaps ? `Drift: ${envName} and origin/main disagree.` : `No drift: ${envName} matches origin/main.`);
  bail(gaps ? 1 : 0);
}

if (backfill) {
  if (!hasChecksum) {
    console.error("--backfill-checksums: no checksum column here. Apply migration 0518 first. Nothing was changed.");
    bail(2);
  }
  const missing = checksumRows.filter((r) => !r.checksum);
  const stamps = [];
  for (const { filename } of missing) {
    const sql = currentSql(filename);
    if (sql == null) console.log(`  skipped ${filename}: no file to hash`);
    else stamps.push(`(${literal(filename)}, ${literal(migrationChecksum(sql))})`);
  }
  if (stamps.length) {
    await query(
      `update schema_migrations m set checksum = v.checksum from (values ${stamps.join(", ")}) as v(filename, checksum) where m.filename = v.filename and m.checksum is null;`,
    );
  }
  console.log(`Recorded a checksum for ${stamps.length} row(s) from the files as they are now (${mainSha}).`);
  bail(0);
}

if (forget) {
  if (mainBlobs.has(forget)) {
    console.error(`--forget ${forget}: that file IS on origin/main (${mainSha}), so the row is not an orphan. Nothing was deleted.`);
    bail(2);
  }
  if (!fetched.ok) {
    console.error("--forget: could not fetch origin/main, so an orphan cannot be proved. Nothing was deleted.");
    bail(2);
  }
  if (!applied.has(forget)) {
    console.error(`--forget ${forget}: no such row in schema_migrations. Nothing was deleted.`);
    bail(2);
  }
  await query(`delete from schema_migrations where filename = ${literal(forget)};`);
  console.log(`Deleted one schema_migrations row: ${forget} (no file of that name on origin/main ${mainSha}).`);
  bail(0);
}

if (rerecord) {
  // A failed fetch means origin/main's copy may be stale, and this would record it as the truth.
  if (!fetched.ok) {
    console.error("--rerecord-checksum: could not fetch origin/main, so which SQL to record is unknown. Nothing was changed.");
    bail(2);
  }
  if (!hasChecksum) {
    console.error("--rerecord-checksum: no checksum column here. Apply migration 0518 first. Nothing was changed.");
    bail(2);
  }
  const plan = planRerecord(checksumRows, rerecord, currentSql(rerecord));
  if (plan.refuse) {
    console.error(`--rerecord-checksum ${rerecord}: ${plan.refuse}. Nothing was changed.`);
    bail(2);
  }
  console.log(`${rerecord}\n  old: ${plan.old ?? "(none)"}\n  new: ${plan.new}`);
  if (plan.old === plan.new) {
    console.log("Already matches. Nothing was changed.");
    bail(0);
  }
  await query(`update schema_migrations set checksum = ${literal(plan.new)} where filename = ${literal(rerecord)};`);
  console.log(`Re-recorded one checksum from ${mainBlobs.has(rerecord) ? `origin/main ${mainSha}` : "this checkout"}. No SQL from the file was run.`);
  bail(0);
}

if (baseline) {
  if (!files.includes(baseline)) {
    console.error(`${baseline} is not in ${MIGRATIONS_DIR}.`);
    bail(2);
  }
  const toMark = files.filter((name) => name <= baseline && !applied.has(name));
  if (toMark.length === 0) {
    console.log(`Nothing to baseline — everything up to ${baseline} is already recorded.`);
  } else {
    await query(
      `insert into schema_migrations (filename) values ${toMark
        .map((name) => `(${literal(name)})`)
        .join(", ")} on conflict do nothing;`,
    );
    console.log(`Recorded ${toMark.length} file(s) as applied without running them:`);
    for (const name of toMark) console.log(`  ${name}`);
    for (const name of toMark) applied.add(name);
  }
}

const allPending = files.filter((name) => !applied.has(name));
if (upto && !allPending.includes(upto)) {
  const why = applied.has(upto) ? "already applied" : files.includes(upto) ? "not pending" : `not in ${MIGRATIONS_DIR}`;
  console.error(`--upto ${upto}: ${why}. Pending: ${allPending.join(", ") || "none"}. Nothing was applied.`);
  bail(2);
}
// Earlier pending files go first: there is no applying out of order.
const pending = upto ? allPending.filter((name) => name <= upto) : allPending;
const left = allPending.filter((name) => !pending.includes(name));
console.log(`This checkout: ${applied.size} applied, ${pending.length} pending.`);

if (statusOnly || pending.length === 0) {
  for (const name of pending) {
    console.log(`  pending: ${name}${mainBlobs.has(name) ? "" : " (not on origin/main)"}`);
  }
  if (statusOnly) {
    driftReport();
    checksumSection();
  }
  bail(0);
}

// Print-only: warn about files whose declared reader is not live yet. It
// never refuses and never touches what is applied; any failure here is swallowed.
try {
  const gitOut = (a) => {
    const r = spawnSync("git", a, { encoding: "utf8" });
    if (r.status !== 0) throw new Error(r.stderr);
    return r.stdout.trim();
  };
  const read = (ref, path) => {
    const r = spawnSync("git", ["show", `${ref}:${path}`], { encoding: "utf8" });
    return r.status === 0 ? r.stdout : null;
  };
  const { warnings, notes } = consumerReport(
    pending.map((name) => ({ name, sql: readFileSync(join(MIGRATIONS_DIR, name), "utf8") })),
    {
      release: await liveRelease({
        siteOrigin: SITE_ORIGINS[envName],
        git: gitOut,
        hasCommit: (sha) => spawnSync("git", ["cat-file", "-e", `${sha}^{commit}`]).status === 0,
      }),
      read,
    },
  );
  for (const w of warnings) console.warn(`WARNING ${w}`);
  for (const n of notes) console.log(`  note: ${n}`);
} catch (error) {
  console.log(`  note: consumer check skipped (${error.message.split("\n")[0]}).`);
}

// The grants check, on the pending files, before any of them reaches a
// database. It already runs in lint, but lint runs after the apply, and the
// dev database is shared by every branch's CI: on 2026-10-07 the first
// version of 0153 granted is_admin() to anon, was applied at 00:19Z, and
// turned public-views red on two unrelated branches until a corrected copy
// was re-run some fifteen minutes later — while lint on its own branch was
// already refusing the file (docs/decisions/2026-10-07-public-views-overnight.md).
// A dry-run still runs, so the SQL can be tried, but nothing is applied.
// --all-history exempts only the files that predate the rule (see top of file).
const grantChecked = allHistory
  ? pending.filter((name) => Number(name.match(/^(\d+)_/)?.[1] ?? Infinity) > GRANTS_RULE_STARTS_AFTER)
  : pending;
if (allHistory) {
  console.log(
    `--all-history: grants check skipped for ${pending.length - grantChecked.length} file(s) numbered ${String(GRANTS_RULE_STARTS_AFTER).padStart(4, "0")} or below; ${grantChecked.length} still checked.`,
  );
}
if (grantChecked.length) {
  const grants = spawnSync(
    process.execPath,
    [join("scripts", "check-migration-grants.mjs"), ...grantChecked.map((name) => join(MIGRATIONS_DIR, name))],
    { encoding: "utf8" },
  );
  if (grants.status !== 0) {
    process.stderr.write(grants.stderr || grants.stdout);
    if (!dryRun) {
      console.error(
        "\napply-migrations: check-migration-grants refuses the pending file(s) above, so nothing was applied." +
          `\nThe ${envName} database is shared, and what it holds is what every other branch's CI checks against. Fix the file first.`,
      );
      bail(1);
    }
    console.log("Dry run continues; a real apply would refuse these files.");
  }
}

if (upto) console.log(`--upto ${upto}: ${pending.length} file(s) in order, stopping after it.`);
const done = [];
for (const name of pending) {
  const sql = readFileSync(join(MIGRATIONS_DIR, name), "utf8");
  process.stdout.write(`${dryRun ? "dry-run" : "applying"} ${name} … `);
  try {
    await query(
      `begin;\n${sql}\ninsert into schema_migrations (filename${hasChecksum ? ", checksum" : ""}) values (${literal(name)}${
        hasChecksum ? `, ${literal(migrationChecksum(sql))}` : ""
      });\n${dryRun ? "rollback" : "commit"};`,
    );
    console.log("ok");
    done.push(name);
    if (!hasChecksum && !dryRun) hasChecksum = await columnExists(); // 0518 itself switches recording on for the files after it
  } catch (error) {
    console.log("FAILED");
    console.error(error.message);
    if (dryRun && done.length) {
      // Each file is tried in its own begin…rollback, so the earlier pending
      // files are gone by now. Retry with them in the same transaction to tell
      // a dependent file from a broken one. Diagnosis only; nothing is kept.
      try {
        await query(
          `begin;\n${[...done, name].map((n) => readFileSync(join(MIGRATIONS_DIR, n), "utf8")).join("\n;\n")}\nrollback;`,
        );
        console.error(
          `\nNOT a fault in ${name}: it runs cleanly after ${done.join(", ")}. The dry-run rolls each file back before the next, so it cannot see what they add.` +
            "\nA real apply commits each file first, so this one is expected to apply.",
        );
        done.push(name);
        continue;
      } catch (again) {
        console.error(
          `\nStill fails with ${done.join(", ")} run first (${again.message.split("\n")[0]}). A new enum value cannot be used in the transaction that adds it, so that case also reads as a failure here; if ${name} uses one, read both files.`,
        );
      }
    }
    console.error(`Stopped at ${name}; nothing from it was kept. Fix the file and re-run.`);
    bail(1);
  }
}

if (left.length) {
  console.log(`\nDeliberately left pending (--upto ${upto}), ${left.length} file(s):`);
  for (const name of left) console.log(`  ${name}`);
  console.log("--status and --drift will list these as pending. That is expected until they are applied.");
}
if (dryRun) console.log("Dry run only — nothing was applied.");
}

await runMain(main);
