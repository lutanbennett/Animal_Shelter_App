// Export ONE shelter's data, and nothing of any other shelter's (#sxyw3, part 11 of the tenancy programme).
// README "Backups" -> "Exporting one shelter". docs/decisions/2026-11-17-per-shelter-export.md.
//
//   node scripts/shelter-export.mjs --shelter lanna --out C:\Temp\lanna-export [--env test|uat|production]
//       reads from the database (SUPABASE_DB_URL if set, else the Management API; lib/export-sql.mjs), writes ONE age-encrypted SQL file (never plaintext), prints a count per table
//   node scripts/shelter-export.mjs --shelter lanna --prove [--port 55433]
//       the proof: exports, then loads the export (in memory, ephemeral key) into an empty throwaway PostgreSQL
//       server and checks (a) every row is there, (b) no other shelter's row is, (c) every foreign key resolves
//   add --readable to either: ALSO a second age-encrypted file, <...>-readable.zip.age, holding one CSV per table of the
//       shelter's own records and a README.txt (#offbd, docs/shelter-offboarding.md). Built from the SAME rows the SQL
//       copy read, so the two cannot disagree. With --prove it is decrypted in memory and checked as (d).
//
// The proof builds its empty database from the source catalogue, not the migrations (no triggers/defaults/RLS): see docs/decisions/2026-11-18-export-proof-catalogue-rebuild.md.
// The export is DATA ONLY: a new database gets its tables from the migrations, as a new shelter's would. Rows are read
// per table with the shelter filter built in scripts/lib/shelter-export.mjs and nowhere else. A row with a null
// shelter_id stops the export and is named: dropping it loses data and including it leaks (decision file).
// Nothing is written unencrypted: the SQL is built in memory and goes straight into age. ONE exception, never the default:
// --plain-for-request <id> (the Pi job only, docs/decisions/2026-12-07-shelter-leave-export.md) writes the same two files
// unencrypted for a shelter that is to be handed its data. It refuses unless the database holds a claimed plain request with
// that id for that shelter, which only a product administrator's press creates.

import { spawn, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { generateIdentity, identityToRecipient } from "age-encryption";
import { decryptBackup, encryptBackup, parseRecipients } from "./lib/backup-crypto.mjs";
import { envFile, loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
import { foreignRows, insertSql, nullRowsSql, parseCsv, plainRefusal, planTables, q, readablePlan, readmeText, selectSql, toCsv, unzipFiles, zipFiles } from "./lib/shelter-export.mjs";
import { ExitRequest, bail, runMain } from "./lib/exit.mjs";
import { insideRepoMessage } from "./lib/outside-repo.mjs";
import { unknownArgs, unknownArgsMessage } from "./lib/args.mjs";
import { settleShelterRef } from "./lib/shelter-ref.mjs";
import { NO_ROUTE, directConnection, directSql, exportRoute, findPsql } from "./lib/export-sql.mjs";

async function main() {

const { name: envName, rest: args } = parseEnvArg(process.argv.slice(2));
// Before anything is read or written (#sflag). --env was already taken out of args by parseEnvArg.
{ const unknown = unknownArgs(args, { flags: ["--prove", "--readable"], valued: ["--shelter","--confirm-shelter", "--out", "--port", "--age-recipient", "--plain-for-request"] }); if (unknown.length) fail(unknownArgsMessage("shelter-export", unknown)); }
const val = (f) => { const i = args.indexOf(f); return i < 0 ? null : args[i + 1]; };
const prove = args.includes("--prove");
const readable = args.includes("--readable"); // #offbd: also the copy a person can open
const shelterKey = val("--shelter");
const outDir = val("--out");
const port = Number(val("--port") ?? 55433);
const PAGE = 500;
let authFks = 0;
const plainAsked = args.includes("--plain-for-request");
const plainFor = plainAsked ? val("--plain-for-request") : null;
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

if (!shelterKey || !/^[a-z0-9_-]+$/.test(shelterKey)) fail("Usage: node scripts/shelter-export.mjs --shelter <key|number> (--out <dir> | --prove) [--env test|uat|production]");
if (!prove && !outDir) fail("Give --out <dir> (outside the repo) or --prove.");
const refusal = outDir ? insideRepoMessage("--out", outDir) : null;
if (refusal) fail(refusal);
const plainNo = plainAsked ? plainRefusal({ requestId: plainFor, outDir, prove, readable }) : null;
if (plainNo) fail(plainNo);
const env = loadEnv(envName);
const route = exportRoute(env);
if (!route) fail(NO_ROUTE);
const ref = projectRef(env);
let direct = null;
if (route === "direct") {
  const conn = directConnection(env.SUPABASE_DB_URL, ref);
  if (conn.error) fail(conn.error);
  const psqlExe = findPsql();
  if (!psqlExe) fail("SUPABASE_DB_URL is set but psql was not found. Install PostgreSQL's command-line tools or set PG_BIN.");
  direct = directSql({ psql: psqlExe, ...conn });
}
console.log(`Database route: ${direct ? "direct connection (SUPABASE_DB_URL)" : "Management API"}`);

let recipients;
let identity = null;
if (prove) {
  identity = await generateIdentity(); // ephemeral: lives in this process only
  recipients = [await identityToRecipient(identity)];
} else if (!plainAsked) {
  try { recipients = parseRecipients(val("--age-recipient") ?? env.BACKUP_AGE_RECIPIENT); }
  catch (e) { fail(`Exports are always encrypted, and ${e.message}\nSet BACKUP_AGE_RECIPIENT in ${envFile(envName)} (or pass --age-recipient).`); }
}

// --- 1. what to export -------------------------------------------------------

const registry = JSON.parse(readFileSync(join(repoRoot, "docs", "tenancy-shared-tables-registry.json"), "utf8"));
const rawCols = await sql(`select c.relname as t, a.attname as c from pg_attribute a join pg_class c on c.oid = a.attrelid
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' order by c.relname, a.attnum`);
const scopedSet = new Set((await sql(`select c.relname t from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attname = 'shelter_id' and not a.attisdropped
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'`)).map((r) => r.t));
const byTable = new Map();
for (const r of rawCols) (byTable.get(r.t) ?? byTable.set(r.t, []).get(r.t)).push({ name: r.c });
const fks = await sql(`select c.conrelid::regclass::text as child, c.confrelid::regclass::text as parent from pg_constraint c
  where c.contype = 'f' and c.connamespace = 'public'::regnamespace and c.confrelid::regclass::text !~ '\\.'`);
const catalog = {
  tables: [...byTable].map(([name, columns]) => ({ name, scoped: scopedSet.has(name), columns })),
  fks: fks.map((f) => ({ child: f.child, parent: f.parent })),
};
const plan = planTables(catalog, registry);
if (plan.problems.length) fail(`Not exporting; the registry does not cover every table:\n  ${plan.problems.join("\n  ")}`);

// #shnum: the export only reads the database and writes a file outside it, so a number needs no confirmation, but it is always printed.
const settled = await settleShelterRef({ q: sql, ref: shelterKey, apply: false });
if (settled.error) fail(settled.error + ` (on ${envName})`);
const shelter = settled.shelter;
console.log(`Environment ${envName} (${ref}); shelter ${shelter.key} (${shelter.id})`);
console.log(`${plan.tables.length} tables to export (${plan.tables.filter((t) => t.kind === "scoped").length} scoped, ${plan.tables.filter((t) => t.kind !== "scoped").length} shared); ${plan.cyclic.length} in or behind a foreign-key cycle`);

if (plainAsked) {
  const [asked] = await sql(`select 1 as ok from public.shelter_export_requests where id = '${plainFor}' and subject_shelter_id = '${shelter.id}' and plain and status = 'claimed'`);
  if (!asked) fail("REFUSED: --plain-for-request: no claimed plain export request with that id for this shelter. Nothing written.");
}

// A row with no shelter: refuse and name it.
const nulls = (await sql(nullRowsSql(plan.tables))).filter((r) => r.n > 0);
if (nulls.length) {
  fail(`REFUSED: ${nulls.reduce((a, r) => a + r.n, 0)} row(s) carry no shelter_id, so they belong to nobody and the export cannot say whose they are:\n  ${
    nulls.map((r) => `${r.t}: ${r.n}`).join("\n  ")
  }\nAssign them to their shelter (or delete them), then run it again. Dropping them loses data; including them leaks.`);
}

// --- 2. read, in load order, into memory --------------------------------------

const tag = `e${Math.random().toString(36).slice(2, 10)}`;
const parts = [`-- shelter export: ${shelter.key} (${shelter.id}) from ${envName}, ${new Date().toISOString()}\n-- DATA ONLY. Load into a database that already has the schema (the migrations).\nbegin;\n`];
const expected = new Map();
const rowsFor = new Map(); // --readable only: the rows already read, kept in memory for the CSVs
let inCycle = false;
for (const t of plan.tables) {
  const cyc = plan.cyclic.includes(t.name);
  if (cyc && !inCycle) { parts.push("set local session_replication_role = replica; -- the cycle group: loaded last, checked after\n"); inCycle = true; }
  const s = selectSql(t, shelter.id);
  const [{ n }] = await sql(s.count);
  expected.set(t.name, n);
  let got = 0;
  for (let off = 0; off < n; off += PAGE) {
    const [{ rows }] = await sql(s.page(off, PAGE));
    got += rows.length;
    parts.push(insertSql(t, rows, tag));
    if (readable) (rowsFor.get(t.name) ?? rowsFor.set(t.name, []).get(t.name)).push(...rows);
  }
  if (got !== n) fail(`${t.name}: counted ${n} rows, read ${got}. The table changed while it was being read; run it again.`);
}
parts.push("commit;\n");
const script = parts.join("");
const total = [...expected.values()].reduce((a, b) => a + b, 0);
console.log(`Read ${total} rows. Counts per table (non-empty):`);
for (const [t, n] of expected) if (n) console.log(`  ${t.padEnd(36)} ${n}`);

// What goes to disk: age-encrypted, except in the one plain mode.
const seal = async (bytes) => (plainAsked ? Buffer.from(bytes) : Buffer.from(await encryptBackup(bytes, recipients)));
const ext = plainAsked ? "" : ".age";
const sealedAs = plainAsked ? "NOT encrypted: the shelter's plain copy" : "encrypted; no plaintext file exists";
const encrypted = await seal(new TextEncoder().encode(script));
if (outDir) {
  mkdirSync(outDir, { recursive: true, mode: 0o700 });
  const file = join(outDir, `lannacare-${envName}-shelter-${shelter.key}-${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}.sql${ext}`);
  writeFileSync(file, encrypted, { mode: 0o600 });
  chmodSync(file, 0o600);
  console.log(`Wrote ${file} (${(encrypted.length / 1024).toFixed(1)} KB, ${sealedAs}).`);
}

// --- 2b. the readable copy (--readable, #offbd) ---------------------------------
// From the rows read above, nothing read again. Every row is checked to be this shelter's before it goes in. Built in memory and
// encrypted, like the SQL: the person running the handover decrypts it (docs/shelter-offboarding.md, step 5).
let readableEncrypted = null;
let readableFiles = [];
if (readable) {
  const rp = readablePlan(plan.tables);
  const at = new Date().toISOString();
  const entries = [];
  const leak = [];
  for (const t of rp.include) {
    const rows = rowsFor.get(t.name) ?? [];
    if (!rows.length) continue;
    const n = foreignRows(t, rows, shelter.id);
    if (n) leak.push(`${t.name}: ${n}`);
    const file = `${t.name}.csv`;
    entries.push({ name: file, data: Buffer.from(toCsv(t.columns, rows), "utf8") });
    readableFiles.push({ file, table: t.name, kind: t.kind, rows: rows.length, columns: t.columns.map((c) => c.name), dropped: t.dropped });
  }
  if (leak.length) fail(`REFUSED: the readable copy would hold rows that are not ${shelter.key}'s:\n  ${leak.join("\n  ")}`);
  const readme = readmeText({ shelter, envName, at, files: readableFiles, leftOut: rp.leftOut });
  const zip = zipFiles([{ name: "README.txt", data: Buffer.from(readme, "utf8") }, ...entries]);
  readableEncrypted = await seal(zip);
  console.log(`Readable copy: ${readableFiles.length} CSV files and README.txt; left out: ${rp.leftOut.map((l) => l.table).join(", ") || "nothing"}.`);
  for (const f of readableFiles.filter((x) => x.dropped.length)) console.log(`  ${f.file}: columns left out (secrets): ${f.dropped.join(", ")}`);
  if (outDir) {
    const file = join(outDir, `lannacare-${envName}-shelter-${shelter.key}-${at.replace(/[-:]/g, "").slice(0, 15)}-readable.zip${ext}`);
    writeFileSync(file, readableEncrypted, { mode: 0o600 });
    chmodSync(file, 0o600);
    console.log(`Wrote ${file} (${(readableEncrypted.length / 1024).toFixed(1)} KB, ${sealedAs}).`);
  }
}

// --- 2c. the record that this export happened (0485) ---------------------------------
// The console's "wipe the sample data" press cannot write a file, so it asks for THIS row instead: an unused export of the shelter
// from the last 24 hours. Written only once every file above is on disk. The file's name is kept, never its contents. A database
// without 0485 yet (production before its next release) just has no record to write: the export itself is complete.
if (outDir) {
  try {
    await sql(`insert into public.trial_export_log (subject_shelter_id, rows_exported, file_name) values ('${shelter.id}', ${total}, '${join(outDir, "").replace(/'/g, "''")}')`);
    console.log("Recorded this export (trial_export_log): the console's sample-wipe press will accept it for 24 hours, once.");
  } catch (e) {
    console.log(`Not recorded (${String(e.message).slice(0, 120)}): the export is complete, but a console press that asks for a recorded export will not see it.`);
  }
}

// --- 3. the proof ------------------------------------------------------------

if (prove) await proveIt();

async function proveIt() {
  const bin = findPgBin();
  const exe = (n) => join(bin, process.platform === "win32" ? `${n}.exe` : n);
  const dir = mkdtempSync(join(tmpdir(), "lannacare-shelter-export-"));
  const dataDir = join(dir, "data");
  const conn = (db) => ["-h", "localhost", "-p", String(port), "-U", "postgres", "-d", db];
  const run = (cmd, a, input) => {
    const r = spawnSync(cmd, a, { input, encoding: "utf8", maxBuffer: 512 * 1024 ** 2 });
    if (r.status !== 0) throw new Error(`${cmd} exited ${r.status ?? r.error?.message}: ${(r.stderr || "").trim().slice(0, 2000)}`);
    return r.stdout;
  };
  const psql = (db, text) => run(exe("psql"), [...conn(db), "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1"], text).trim();
  let started = false;
  let failures = 0;
  const check = (ok, pass, bad) => { if (!ok) failures++; console.log(`  ${ok ? "ok  " : "FAIL"} ${ok ? pass : bad}`); };
  try {
    console.log("\nProof: an empty throwaway database, the export decrypted in memory and loaded into it");
    run(exe("initdb"), ["-D", dataDir, "-U", "postgres", "--auth=trust", "-E", "UTF8", "--locale=C"]);
    const r = spawnSync(exe("pg_ctl"), ["-D", dataDir, "-o", `-p ${port} -c listen_addresses=localhost`, "-l", join(dir, "server.log"), "-w", "start"], { stdio: "ignore" });
    if (r.status !== 0) throw new Error(`pg_ctl start exited ${r.status}; is port ${port} in use? try --port`);
    started = true;
    psql("postgres", "create database proof");
    psql("proof", await schemaSql());

    const plain = Buffer.from(await decryptBackup(encrypted, identity)).toString("utf8");
    run(exe("psql"), [...conn("proof"), "-X", "-q", "-v", "ON_ERROR_STOP=1"], plain);

    console.log("Checks:");
    // (a) every row of the shelter is there
    const short = [];
    for (const [t, n] of expected) {
      const got = Number(psql("proof", `select count(*) from ${q(t)}`));
      if (got !== n) short.push(`${t}: exported ${n}, loaded ${got}`);
    }
    check(short.length === 0, `(a) all ${plan.tables.length} tables, ${total} rows: the loaded count equals the shelter's count in the source, table by table`, `(a) counts differ:\n      ${short.join("\n      ")}`);
    // (b) none of anyone else's
    const foreign = [];
    for (const t of plan.tables.filter((x) => x.kind === "scoped")) {
      const n = Number(psql("proof", `select count(*) from ${q(t.name)} where shelter_id is distinct from '${shelter.id}'`));
      if (n) foreign.push(`${t.name}: ${n}`);
    }
    const shelters = Number(psql("proof", "select count(*) from public.shelters"));
    check(foreign.length === 0 && shelters === 1, `(b) no row of another shelter: 0 rows with a different shelter_id in ${plan.tables.filter((x) => x.kind === "scoped").length} scoped tables, and 1 row in shelters`, `(b) LEAK:\n      ${foreign.join("\n      ")}${shelters === 1 ? "" : `\n      shelters holds ${shelters} rows`}`);
    const otherShelters = Number((await sql(`select count(*) n from public.shelters where id <> '${shelter.id}'`))[0].n);
    console.log(`       (the source holds ${otherShelters} other shelter(s); the proof is only worth anything when that is at least 1)`);
    check(otherShelters >= 1, "the source database has a second shelter", "the source has only one shelter, so (b) proves nothing");
    // (c) self-consistent: every foreign key between public tables resolves
    const fkRows = await sql(`select c.conname, c.conrelid::regclass::text child, c.confrelid::regclass::text parent,
      (select string_agg(quote_ident(a.attname), ',' order by k.ord) from unnest(c.conkey) with ordinality k(n, ord) join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.n) cols,
      (select string_agg(quote_ident(a.attname), ',' order by k.ord) from unnest(c.confkey) with ordinality k(n, ord) join pg_attribute a on a.attrelid = c.confrelid and a.attnum = k.n) pcols
      from pg_constraint c where c.contype = 'f' and c.connamespace = 'public'::regnamespace and c.confrelid::regclass::text !~ '\\.'`);
    const orphans = [];
    for (const f of fkRows) {
      const cc = f.cols.split(","); const pc = f.pcols.split(",");
      const n = Number(psql("proof", `select count(*) from ${q(f.child)} c where ${cc.map((c) => `c.${c} is not null`).join(" and ")} and not exists (select 1 from ${q(f.parent)} p where ${cc.map((c, i) => `p.${pc[i]} = c.${c}`).join(" and ")})`));
      if (n) orphans.push(`${f.child}.${f.conname} -> ${f.parent}: ${n}`);
    }
    check(orphans.length === 0, `(c) self-consistent: ${fkRows.length} foreign keys between public tables, 0 child rows without their parent`, `(c) ORPHANS:\n      ${orphans.join("\n      ")}`);
    // (d) the readable copy (--readable): decrypted in memory, every CSV parsed back; its row count equals the export's for that
    // table, every shelter_id (or the shelters row's id) is this shelter's, and no secret column is present.
    if (readable) {
      const files = unzipFiles(Buffer.from(await decryptBackup(readableEncrypted, identity)));
      const bad = [];
      if (!files.some((f) => f.name === "README.txt" && f.data.toString("utf8").includes(`(${shelter.key})`))) bad.push("README.txt missing or names another shelter");
      for (const meta of readableFiles) {
        const f = files.find((x) => x.name === meta.file);
        if (!f) { bad.push(`${meta.file}: missing from the zip`); continue; }
        const { header, rows } = parseCsv(f.data.toString("utf8"));
        if (rows.length !== expected.get(meta.table)) bad.push(`${meta.file}: ${rows.length} rows, the export read ${expected.get(meta.table)}`);
        const col = header.indexOf(meta.kind === "own-row" ? "id" : "shelter_id");
        if (col < 0) bad.push(`${meta.file}: no ${meta.kind === "own-row" ? "id" : "shelter_id"} column to check`);
        else if (rows.some((r) => r[col] !== shelter.id)) bad.push(`${meta.file}: LEAK, a row of another shelter`);
        if (meta.dropped.some((d) => header.includes(d))) bad.push(`${meta.file}: a secret column is present`);
      }
      if (files.length !== readableFiles.length + 1) bad.push(`the zip holds ${files.length} files, expected ${readableFiles.length + 1}`);
      const rowsIn = readableFiles.reduce((a, f) => a + f.rows, 0);
      check(bad.length === 0, `(d) the readable copy: ${readableFiles.length} CSV files and README.txt, ${rowsIn} rows; each file's count equals the export's, every row is ${shelter.key}'s, no secret column`, `(d) READABLE COPY:\n      ${bad.join("\n      ")}`);
    }
  } catch (e) {
    if (e instanceof ExitRequest) throw e; // fail() already said why; finally still cleans up
    failures++;
    console.error(`\nStopped: ${e.message}`);
  } finally {
    if (started) spawnSync(exe("pg_ctl"), ["-D", dataDir, "-m", "fast", "-w", "stop"], { stdio: "ignore" });
    rmSync(dir, { recursive: true, force: true });
    console.log(`\nServer stopped and ${dir} deleted${existsSync(dir) ? " - FAILED, delete it by hand" : ""}.`);
  }
  if (failures) { console.error(`\nPROOF FAILED: ${failures} check(s).`); bail(1); }
  console.log("\nPROOF PASSED.");
  console.log("Not proved here: auth.users (the logins) is not part of the export; ", `${authFks} foreign key(s) from public tables point at it.`);
}


/** The empty database's structure, rebuilt from the source's catalogue: columns, keys and every public->public foreign key. A new shelter's database gets the real thing from the migrations. */
async function schemaSql() {
  const types = await sql(`select format_type(a.atttypid, a.atttypmod) as ft, c.relname t, a.attname c, a.attnotnull nn, a.attidentity ident, a.attgenerated gen, a.atttypid::regtype::text as rt
    from pg_attribute a join pg_class c on c.oid = a.attrelid where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped order by c.relname, a.attnum`);
  const enums = await sql(`select t.typname n, string_agg(quote_literal(e.enumlabel), ',' order by e.enumsortorder) l from pg_type t join pg_enum e on e.enumtypid = t.oid where t.typnamespace = 'public'::regnamespace group by 1`);
  const cons = await sql(`select c.conrelid::regclass::text t, c.contype, c.conname, pg_get_constraintdef(c.oid) def, c.confrelid::regclass::text parent
    from pg_constraint c where c.connamespace = 'public'::regnamespace and c.contype in ('p','u','f') order by c.contype desc, c.conname`);
  const out = ["create extension if not exists pgcrypto;"];
  for (const e of enums) out.push(`create type public.${e.n} as enum (${e.l});`);
  const tables = new Map();
  for (const c of types) {
    const ft = c.ft;
    (tables.get(c.t) ?? tables.set(c.t, []).get(c.t)).push(`"${c.c}" ${ft}${c.nn ? " not null" : ""}`);
  }
  for (const [t, cols] of tables) out.push(`create table ${q(t)} (${cols.join(", ")});`);
  // primary keys and uniques first (foreign keys need them), then foreign keys to public tables
  for (const c of cons.filter((x) => x.contype !== "f")) out.push(`alter table ${q(c.t.replace(/^public\./, ""))} add constraint "${c.conname}" ${c.def};`);
  for (const c of cons.filter((x) => x.contype === "f")) {
    if (/\./.test(c.parent)) { authFks++; continue; }
    out.push(`alter table ${q(c.t.replace(/^public\./, ""))} add constraint "${c.conname}" ${c.def};`);
  }
  return out.join("\n");
}

async function sql(query) {
  if (direct) {
    try { return await direct(query); } catch (e) { fail(e.message); }
  }
  let res;
  for (let attempt = 1; ; attempt++) {
    try {
      res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query }),
      });
      break;
    } catch (e) {
      if (attempt >= 5) fail(`Management API unreachable: ${e.cause?.code ?? e.message}`);
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
  const text = await res.text();
  if (!res.ok) fail(`Management API ${res.status}: ${text.slice(0, 400)}`);
  return JSON.parse(text);
}

function fail(message) {
  console.error(message);
  bail(1);
}

function findPgBin() {
  const candidates = [];
  if (process.env.PG_BIN) candidates.push(process.env.PG_BIN);
  const roots = ["C:\\Program Files\\PostgreSQL"];
  if (process.env.LOCALAPPDATA) roots.push(join(process.env.LOCALAPPDATA, "Programs", "PostgreSQL"));
  for (const root of roots.filter(existsSync)) for (const v of readdirSync(root).sort((a, b) => Number(b) - Number(a))) candidates.push(join(root, v, "bin"));
  for (const b of candidates) {
    const ext = process.platform === "win32" ? ".exe" : "";
    if (existsSync(join(b, `initdb${ext}`)) && existsSync(join(b, `psql${ext}`))) return b;
  }
  return fail("PostgreSQL 17 server programs (initdb, pg_ctl, psql) not found. README \"Backups\" says how to get them, or set PG_BIN.");
}
}

await runMain(main);
