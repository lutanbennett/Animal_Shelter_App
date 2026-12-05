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
// WHY A JOB ON THE PI: the export needs the Management API token and the age recipient, which only a machine holds
// (docs/decisions/2026-12-04-export-press-needs-a-job-connect-scripts-stay.md). Both come from .env.deploy.<env> in the repo,
// the same file drive-mirror reads. This script never reads or prints either.
// WHERE THE FILE GOES: <dest>/_exports/<shelter key>-<UTC time>/, on the encrypted USB partition. Only *.age files are ever there:
// shelter-export.mjs writes nothing unencrypted, and this job checks the folder afterwards and FAILS the request (and deletes the
// stray file) if it finds anything else. Never emailed, never put in Drive, never served by the app.
// WHICH SHELTERS: any, including a closed one. A shelter that has left is exactly the one that asks for its data, so this job
// does not skip a closed shelter (declared exempt in scripts/pi/scheduled-jobs.json).
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { loadEnv, parseEnvArg } from "../lib/env.mjs";
import { unknownArgs, unknownArgsMessage } from "../lib/args.mjs";
import { exitWith } from "../lib/exit.mjs";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const parsed = parseEnvArg(process.argv.slice(2));
const argv = parsed.rest;
const envName = process.argv.includes("--env") ? parsed.name : "production"; // the Pi's job is production unless told otherwise
const unknown = unknownArgs(argv, { flags: ["--status", "--plan"], valued: ["--dest"] });
if (unknown.length) { console.error(unknownArgsMessage("shelter-export-job", unknown)); await exitWith(2); }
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
const shelterKey = async (id) => (await rest("GET", "shelters", `select=key&id=eq.${id}`))[0]?.key;
const stamp = () => new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");

if (process.argv.includes("--status")) {
  const rows = await rest("GET", "shelter_export_requests", "select=id,subject_shelter_id,requested_at,readable,status,finished_at,file_path,rows_exported,error&order=requested_at.desc&limit=10");
  if (!rows.length) console.log("no requests yet");
  for (const r of rows) console.log(`${r.requested_at} ${await shelterKey(r.subject_shelter_id)} ${r.status}${r.readable ? " +readable" : ""}${r.file_path ? " " + r.file_path : ""}${r.error ? " ERROR: " + r.error : ""}`);
  await exitWith(0);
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

const pending = await rest("GET", "shelter_export_requests", "select=id,subject_shelter_id,readable&status=eq.pending&order=requested_at.asc");
if (process.argv.includes("--plan")) {
  console.log(`shelter-export-job --plan (${envName}): ${pending.length} pending request(s); nothing copied or written.`);
  for (const p of pending) console.log(`  ${await shelterKey(p.subject_shelter_id)}${p.readable ? " (+readable)" : ""} -> ${path.join(DEST, "_exports", "<key>-<time>")}`);
  console.log(`  destination ${fs.existsSync(DEST) ? "is there" : "is MISSING (a real run would fail every request)"}`);
  await exitWith(0);
}
if (!pending.length) { console.log("shelter-export-job: nothing asked for."); await exitWith(0); }
if (!fs.existsSync(DEST)) { console.error(`shelter-export-job: ${DEST} is not there (is the encrypted drive mounted?). Requests stay pending.`); await exitWith(1); }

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
    const args = ["scripts/shelter-export.mjs", "--env", envName, "--shelter", key, "--out", out, ...(p.readable ? ["--readable"] : [])];
    const r = spawnSync(process.execPath, args, { cwd: repo, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) throw new Error(`export exited ${r.status}: ${(r.stderr || r.stdout || "").trim().split("\n").slice(-3).join(" | ").slice(0, 500)}`);
    const strays = fs.readdirSync(out).filter((f) => !f.endsWith(".age"));
    for (const f of strays) fs.rmSync(path.join(out, f), { force: true });
    if (strays.length) throw new Error(`a file that is not encrypted turned up (${strays.join(", ")}); deleted, request failed`);
    const log = await rest("GET", "trial_export_log", `select=rows_exported&subject_shelter_id=eq.${p.subject_shelter_id}&order=exported_at.desc&limit=1`).catch(() => []);
    await finish({ status: "done", file_path: out, rows_exported: log[0]?.rows_exported ?? null, error: null });
    console.log(`shelter-export-job: ${key} done -> ${out}`);
  } catch (e) {
    failed++;
    fs.rmSync(out, { recursive: true, force: true }); // a failed run leaves no half-written folder behind
    await finish({ status: "failed", error: String(e.message).slice(0, 800) }).catch(() => {});
    console.error(`shelter-export-job: ${key ?? p.subject_shelter_id} FAILED: ${e.message}`);
  }
}
await exitWith(failed ? 1 : 0);
