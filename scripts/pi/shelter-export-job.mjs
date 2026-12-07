#!/usr/bin/env node
// The Pi job that performs a shelter's export when the platform console asks for one (#noscr, 0487,
// docs/decisions/2026-12-05-shelter-export-job.md). The press writes a row in shelter_export_requests; this claims ONE pending
// row at a time, runs scripts/shelter-export.mjs for that shelter, and records the outcome on the row.
//
//   node scripts/pi/shelter-export-job.mjs [--env production|uat|test] [--dest <dir>] [--status | --plan]
//
// --plan writes nothing and runs nothing: it lists the pending requests and where each file would go.
// --status prints the latest requests and how each went (read only).
//
// WHY A JOB ON THE PI: the export needs the database connection string (SUPABASE_DB_URL, one project; never the account-wide
// Management API token) and the age recipient, which only a machine holds
// (docs/decisions/2026-12-04-export-press-needs-a-job-connect-scripts-stay.md). Both come from .env.deploy.<env> in the repo,
// the same file drive-mirror reads. This script never reads or prints either.
// WHERE THE FILES GO (docs/decisions/2026-12-07-shelter-leave-export.md): a request from the console is PLAIN. The two files are
// written under <dest>/_exports/ on the encrypted USB partition, uploaded to the private bucket "shelter-exports" under
// <request id>/, and the local folder is deleted at once, success or not. The stored copy is deleted here when it expires
// (7 days) or an hour after every file has been taken through the link. A row from before 0495 (plain = false) is still written
// encrypted and stays on the drive. Never emailed, never put in Drive.
// WHICH SHELTERS: any, including a closed one. A shelter that has left is exactly the one that asks for its data, so this job
// does not skip a closed shelter (declared exempt in scripts/pi/scheduled-jobs.json).
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { loadEnv, parseEnvArg } from "../lib/env.mjs";
import { unknownArgs, unknownArgsMessage } from "../lib/args.mjs";
import { runMain } from "../lib/exit.mjs";

// Every early finish is a `return <code>`: exitWith does not stop a script, so calling it mid-file fell through (#xstat).
await runMain(async () => {
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const parsed = parseEnvArg(process.argv.slice(2));
const argv = parsed.rest;
const envName = process.argv.includes("--env") ? parsed.name : "production"; // the Pi's job is production unless told otherwise
const unknown = unknownArgs(argv, { flags: ["--status", "--plan"], valued: ["--dest"] });
if (unknown.length) { console.error(unknownArgsMessage("shelter-export-job", unknown)); return 2; }
const val = (f, d) => { const i = argv.indexOf(f); return i < 0 ? d : argv[i + 1]; };
const DEST = val("--dest", process.env.MIRROR_DEST || "/mnt/lanna-mirror");
const STALE_MS = 3 * 60 * 60 * 1000; // a claimed request older than this was interrupted (the unit's own timeout is 2h)

const env = loadEnv(envName);
const base = `${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1`;
const headers = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json" };

async function rest(method, table, query, body, prefer) {
  const r = await fetch(`${base}/${table}?${query}`, { method, headers: { ...headers, ...(prefer ? { Prefer: prefer } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(`${method} ${table}: HTTP ${r.status}`);
  return method === "GET" || prefer?.includes("representation") ? r.json() : null;
}
const BUCKET = "shelter-exports";
const KEEP_MS = 7 * 24 * 60 * 60 * 1000;
async function storage(method, route, body, type = "application/json") {
  const r = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/${route}`, { method, headers: { ...headers, "Content-Type": type }, body });
  if (!r.ok) throw new Error(r.status === 413 ? "the file is too big for the storage plan" : `storage ${method}: HTTP ${r.status}`);
  return r.json();
}
const removeObjects = (names) => storage("DELETE", `object/${BUCKET}`, JSON.stringify({ prefixes: names }));
const shelterKey = async (id) => (await rest("GET", "shelters", `select=key&id=eq.${id}`))[0]?.key;
const stamp = () => new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");

if (process.argv.includes("--status")) {
  const rows = await rest("GET", "shelter_export_requests", "select=id,subject_shelter_id,requested_at,readable,status,finished_at,file_path,rows_exported,error&order=requested_at.desc&limit=10");
  if (!rows.length) console.log("no requests yet");
  for (const r of rows) console.log(`${r.requested_at} ${await shelterKey(r.subject_shelter_id)} ${r.status}${r.readable ? " +readable" : ""}${r.file_path ? " " + r.file_path : ""}${r.error ? " ERROR: " + r.error : ""}`);
  return 0;
}

// A claimed row nobody finished (the Pi lost power mid-run) would block the shelter's next request for ever: the table allows one open request.
async function failStale() {
  const cutoff = new Date(Date.now() - STALE_MS).toISOString();
  const stale = await rest("GET", "shelter_export_requests", `select=id&status=eq.claimed&claimed_at=lt.${cutoff}`);
  for (const s of stale) {
    if (process.argv.includes("--plan")) { console.log(`shelter-export-job --plan: would mark ${s.id} failed (claimed, never finished)`); continue; }
    await rest("PATCH", "shelter_export_requests", `id=eq.${s.id}&status=eq.claimed`, { status: "failed", finished_at: new Date().toISOString(), error: "interrupted: claimed but never finished" });
  }
}
await failStale();

// Delete stored copies that have expired or been taken, and any folder whose request row is gone (a removed shelter).
async function purge() {
  const dry = process.argv.includes("--plan");
  const rows = await rest("GET", "shelter_export_requests", "select=id,files,expires_at,link_used,link_last_used_at&plain=is.true&purged_at=is.null&status=eq.done");
  for (const r of rows) {
    const expired = Date.parse(r.expires_at) <= Date.now();
    const taken = r.files.every((f) => r.link_used.includes(f)) && Date.parse(r.link_last_used_at) < Date.now() - 60 * 60 * 1000;
    if (!expired && !taken) continue;
    if (dry) { console.log(`shelter-export-job --plan: would delete the stored copy of ${r.id} (${expired ? "expired" : "downloaded"})`); continue; }
    await removeObjects(r.files.map((f) => `${r.id}/${f}`));
    await rest("PATCH", "shelter_export_requests", `id=eq.${r.id}`, { purged_at: new Date().toISOString(), link_token_hash: null });
    console.log(`shelter-export-job: stored copy of ${r.id} deleted`);
  }
  const list = (prefix) => storage("POST", `object/list/${BUCKET}`, JSON.stringify({ prefix, limit: 1000 }));
  for (const folder of await list("")) {
    const [row] = await rest("GET", "shelter_export_requests", `select=status,purged_at&id=eq.${folder.name}`);
    if (row && !row.purged_at && row.status !== "failed") continue;
    const names = (await list(folder.name)).map((o) => `${folder.name}/${o.name}`);
    if (!dry && names.length) await removeObjects(names);
  }
}
await purge();

// A run cut off mid-way can leave plain files behind; only one run happens at a time, so anything unencrypted here is a leftover.
const exportsDir = path.join(DEST, "_exports");
if (!process.argv.includes("--plan") && fs.existsSync(exportsDir)) {
  for (const d of fs.readdirSync(exportsDir)) {
    const dir = path.join(exportsDir, d);
    if (fs.statSync(dir).isDirectory() && fs.readdirSync(dir).some((f) => !f.endsWith(".age"))) fs.rmSync(dir, { recursive: true, force: true });
  }
}

const pending = await rest("GET", "shelter_export_requests", "select=id,subject_shelter_id,readable,plain&status=eq.pending&order=requested_at.asc");
if (process.argv.includes("--plan")) {
  console.log(`shelter-export-job --plan (${envName}): ${pending.length} pending request(s); nothing copied or written.`);
  for (const p of pending) console.log(`  ${await shelterKey(p.subject_shelter_id)}${p.readable ? " (+readable)" : ""} -> ${path.join(DEST, "_exports", "<key>-<time>")}`);
  console.log(`  destination ${fs.existsSync(DEST) ? "is there" : "is MISSING (a real run would fail every request)"}`);
  return 0;
}
if (!pending.length) { console.log("shelter-export-job: nothing asked for."); return 0; }
if (!fs.existsSync(DEST)) { console.error(`shelter-export-job: ${DEST} is not there (is the encrypted drive mounted?). Requests stay pending.`); return 1; }

let failed = 0;
for (const p of pending) { // one at a time, oldest first
  const claimed = await rest("PATCH", "shelter_export_requests", `id=eq.${p.id}&status=eq.pending`, { status: "claimed", claimed_at: new Date().toISOString() }, "return=representation");
  if (!claimed.length) continue; // another run took it
  const key = await shelterKey(p.subject_shelter_id);
  const out = path.join(DEST, "_exports", `${key}-${stamp()}`);
  const finish = (patch) => rest("PATCH", "shelter_export_requests", `id=eq.${p.id}`, { finished_at: new Date().toISOString(), ...patch });
  try {
    if (!key) throw new Error("the shelter no longer exists");
    fs.mkdirSync(out, { recursive: true, mode: 0o700 });
    const args = ["scripts/shelter-export.mjs", "--env", envName, "--shelter", key, "--out", out, ...(p.readable ? ["--readable"] : []), ...(p.plain ? ["--plain-for-request", p.id] : [])];
    const r = spawnSync(process.execPath, args, { cwd: repo, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) throw new Error(`export exited ${r.status}: ${(r.stderr || r.stdout || "").trim().split("\n").slice(-3).join(" | ").slice(0, 500)}`);
    // The folder must hold exactly what this kind of request writes: plain = one .sql and one -readable.zip; otherwise only .age.
    const written = fs.readdirSync(out);
    const wanted = (f) => (p.plain ? f.endsWith(".sql") || f.endsWith("-readable.zip") : f.endsWith(".age"));
    const strays = written.filter((f) => !wanted(f));
    for (const f of strays) fs.rmSync(path.join(out, f), { force: true });
    if (strays.length) throw new Error(`an unexpected file turned up (${strays.join(", ")}); deleted, request failed`);
    const log = await rest("GET", "trial_export_log", `select=rows_exported&subject_shelter_id=eq.${p.subject_shelter_id}&order=exported_at.desc&limit=1`).catch(() => []);
    const done = { status: "done", rows_exported: log[0]?.rows_exported ?? null, error: null };
    if (p.plain) {
      if (written.length !== 2) throw new Error(`expected two files, found ${written.length}`);
      for (const f of written) await storage("POST", `object/${BUCKET}/${p.id}/${f}`, fs.readFileSync(path.join(out, f)), f.endsWith(".zip") ? "application/zip" : "application/sql");
      await finish({ ...done, files: written, expires_at: new Date(Date.now() + KEEP_MS).toISOString() });
      fs.rmSync(out, { recursive: true, force: true });
      console.log(`shelter-export-job: ${key} done, uploaded`);
    } else {
      await finish({ ...done, file_path: out });
      console.log(`shelter-export-job: ${key} done -> ${out}`);
    }
  } catch (e) {
    failed++;
    fs.rmSync(out, { recursive: true, force: true }); // a failed run leaves no half-written folder behind
    await finish({ status: "failed", error: String(e.message).slice(0, 800) }).catch(() => {});
    console.error(`shelter-export-job: ${key ?? p.subject_shelter_id} FAILED: ${e.message}`);
  }
}
return failed ? 1 : 0;
});
