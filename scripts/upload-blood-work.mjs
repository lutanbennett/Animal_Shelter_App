// exit-ok: stop() exits only before any request is open; later failures throw (see stop())
// Load lab reports from the Blood Work inbox on Drive into the app: the
// database half of the /upload-blood-work skill.
//
// The skill (.claude/skills/upload-blood-work/SKILL.md) reads each report and
// decides who, when, where and which panels. This script does everything that
// must come out the same every time: it looks things up, checks the decision
// against the database, and writes it. It refuses rather than guesses, and it
// prints JSON so the skill can read the answer.
//
//   node scripts/upload-blood-work.mjs stage
//       copies the files waiting in the inbox down to .local/blood-work-inbox/
//       and prints where each one is. The skill reads those local copies; this
//       script is the only thing that talks to Drive, and no model is in it
//       (docs/decisions/2026-12-08-blood-work-local-staging.md)
//   node scripts/upload-blood-work.mjs lookup --name "Mom" --name "Coffee" --date 2026-09-29
//       residents whose names match, each with the clinic visits on the day
//       and the day before and the blood tests already on that date; plus
//       every clinic and every blood test type
//   node scripts/upload-blood-work.mjs load --plan plan.json --as <email>
//       dry run: checks the plan, runs the whole write inside begin…rollback
//   node scripts/upload-blood-work.mjs load --plan plan.json --as <email> --apply
//       does it (see WHAT LOAD WRITES)
//   node scripts/upload-blood-work.mjs park --file <drive id> --read read.json --as <email> [--apply]
//       keeps what was read, then moves a report the skill could not place into
//       "No match". --unreadable instead of --read for a file nobody could read.
//       --shelter <key> only if it says it cannot tell which shelter.
//   node scripts/upload-blood-work.mjs create-clinic --name "Siri Pet Hospital" --as <email> [--apply]
//   node scripts/upload-blood-work.mjs create-type --name "SDMA" [--apply]
//
// Add --env production for the live site; without it everything goes to the
// test database, as the other scripts do.
//
// THE PLAN (load --plan):
//   {
//     "file":    { "id": "<drive id in the inbox>", "name": "<file name>" }
//              or { "path": "<a report on this PC>", "name": "<file name>" }: no inbox, nothing to move afterwards
//     "resident": "R-0062",
//     "date":     "2026-09-29",               the collection date on the report
//     "visit":    left out when no visit was recorded: none is made, the tests have none
//              or { "id": "<clinic_visits.id>" }
//              or { "create": { "clinic": "<suppliers.id of a clinic (is_vet)>", "at": "2026-09-29T09:17",
//                               "reason": "Blood test" } }     at = shelter time
//     "patient": { "names": ["Mom", "Coffee"], "species": "Canine", "sex": "FS" },
//                  the patient as PRINTED on the report (file name included for names), copied, never taken from
//                  the record; leave out what is not printed, {} if none of the three is
//     "tests":   [ { "type": "CBC (Complete Blood Count)", "results": "…",
//                    "values": [ { "name": "HCT", "value": "37.2", "unit": "%", "range": "37-55" }, … ] }, … ],
//                  values = EVERY line the report prints for the panel, each string copied as printed
//     "read":    { "model": "<who read it>", "at": "<ISO time, optional>",
//                  "text": "<every word of the report, as read>",
//                  "fields": { "resident", "date", "clinic", "tests" } }
//   }
// "read" is what was read BEFORE anyone answered a question or corrected it, and
// is never edited to agree with the rest of the plan: the difference between the
// two is the point. park's --read file is that same object.
//
// WHAT LOAD WRITES, in one transaction: the clinic visit if the plan creates
// one (status completed), one blood_tests row per panel linked to the plan's
// visit (to none if the plan has none),
// one blood_test_values row per printed value (0657), marked extracted, never
// over a row already there (src/lib/blood-values/analytes.ts names them);
// and one attachments row per blood test, all pointing at the same file; and one
// lab_report_reads row keeping what was read beside what was saved. Every row
// takes the resident's shelter. created_by and the audit actor are the --as person.
//
// DRIVE. TWO accounts. The inbox is on the BWM account (the environment's own). The
// resident's folder is on the account the APP uses for the shelter
// (scripts/lib/shelter-drive.mjs), so only --env production touches it: it uploads
// the report into Residents/<Name> (<code>)/Medical/<yyyy>/<MMDD>/, where the app's
// own upload puts it, attaches that, and only after the database has committed
// moves the original from the inbox to "Loaded into system". A dry run on live
// proves the account can open the resident's folder. If the database
// refuses, the copy goes to the Drive trash and the original stays in the inbox.
// On test the original is attached where it is and nothing on Drive moves, so a
// trial run leaves the inbox exactly as it was.
//
// WHAT MAKES LOAD REFUSE:
//   - a resident code that does not exist, or a resident recorded as deceased
//     (the database locks their record; a person must decide)
//   - a date that is not a real date or is in the future
//   - a visit for another resident, archived, or not on the date or the day
//     before; creating a visit when one already exists on those days
//     (use it, or pass --new-visit if the user said a second visit is right)
//   - a test type that is not in blood_test_types (create-type, after asking)
//   - a plan with no "read": a report's words are not thrown away
//   - a plan with no "patient"
//   - a name, species or sex in "patient" that does not match the resident (src/lib/blood-values/report-match.ts),
//     until the person has said it is the right animal: --confirmed name,sex (only what they were asked about)
//   - a blood test of the same type already on that date for that resident:
//     that is how a report loaded twice is caught
//   - on production, a file that is no longer in the inbox (a "path" file has none)
//
// The database is reached through the Management API as the owner, like
// load-residents.mjs and correct-resident.mjs, so row security does not apply.
// The checks above are what stands in for the app's own.

import { loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { nearMatchReason, normaliseName } from "../src/lib/residents/near-names.ts";
import { wrongDatabase } from "./lib/target-db.mjs";
import { checkResidentFolder, driveUpload } from "./lib/visit-docs-drive.mjs";
import { uploadFileName } from "../src/lib/google/drive-names.ts";
import { comparableRead, flattenFields, readProblems, visitChoice } from "./lib/lab-report-read.mjs";
import { scriptShelterId, requireShelter } from "./lib/shelter-env.mjs";
import { resolveShelterZone, zoneLine } from "./lib/shelter-zone.mjs";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { basename, extname, join } from "node:path";
import { ORDERED_PREFIX, matchBillTests, reportTestsSql } from "./lib/bills-bloodtests.mjs";
import { matchVisit } from "./lib/visit-match.mjs";
import { fileURLToPath } from "node:url";
import { toRows } from "../src/lib/blood-values/analytes.ts";
import { reportMismatches } from "../src/lib/blood-values/report-match.ts";

// The skill's three Drive folders on the BWM account (2026-10-15).
export const FOLDERS = {
  inbox: "1eV7t2VXJjxqs3wSdvbYz1HO2K8YFwiqL",
  loaded: "1_1F3vebTZ6bp9u9GNvEpbmtD6J0pRzwD",
  noMatch: "1isyTC7XDIdf0s9xtaRKDUWLeFGitl-qw",
};
const LOCAL_MIME = { ".pdf": "application/pdf", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".heic": "image/heic" };
const FOLDER_MIME = "application/vnd.google-apps.folder";
// Gitignored (.local/): lab reports name residents and the repo is public.
const STAGING = fileURLToPath(new URL("../.local/blood-work-inbox/", import.meta.url));

const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const command = argv[0];
const values = (flag) => argv.flatMap((a, i) => (a === flag && argv[i + 1] !== undefined ? [argv[i + 1]] : []));
const value = (flag) => values(flag)[0];
const apply = argv.includes("--apply");

// Throws rather than exits: process.exit with a fetch still open trips a libuv
// assertion on Windows. The top level prints it.
class Refusal extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}
function fail(message, code = 1) {
  throw new Refusal(message, code);
}
/** Before any request is open, exiting outright is safe. */
function stop(message, code) {
  console.log(JSON.stringify({ ok: false, error: message }, null, 2));
  process.exit(code);
}
function done(result) {
  console.log(JSON.stringify({ ok: true, env: envName, applied: apply, timeZone: SHELTER_TZ, ...result }, null, 2));
}

// ---------------------------------------------------------------------------
// Which database: same guard as correct-resident.mjs
// ---------------------------------------------------------------------------

const live = envName === "production";
const dbName = { test: "test", uat: "UAT", production: "live" }[envName];
const env = loadEnv(envName);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const wrong = wrongDatabase(envName, url);
if (wrong) stop(wrong, 2);
if (!env.SUPABASE_ACCESS_TOKEN) stop("SUPABASE_ACCESS_TOKEN is required (it is what reaches the Management API).", 2);
await requireShelter(env, envName);
const projectRef = refOf(env);

async function query(statement) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: statement }),
  });
  const text = await res.text();
  if (!res.ok) {
    let message = text;
    try {
      message = JSON.parse(text).message ?? text;
    } catch {
      // not JSON
    }
    throw new Error(message);
  }
  return text ? JSON.parse(text) : [];
}

const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const shelterZone = await resolveShelterZone({ argv, query, shelterId: scriptShelterId(env, envName) });
const SHELTER_TZ = shelterZone.zone; // the shelter's own setting; --time-zone overrides; Bangkok only as the stated fallback
console.error(zoneLine(shelterZone));
/** Every shelter_id column defaults to current_shelter_id(), which reads this header; the Management API sends none. */
const inShelter = (id) => `select set_config('request.headers', json_build_object('x-shelter-id', ${q(id)})::text, true);`;

/** The row that keeps what was read. saved === null means the report was parked. */
const readInsert = ({ read, file, actor, attachedId, residentId, saved, typeNames }) => `
  insert into lab_report_reads (read_by, read_at, model, file_drive_id, file_name, attached_drive_file_id, resident_id,
                                outcome, read_text, read_fields, saved_fields)
  values (${q(actor)}, ${read.at ? `${q(read.at)}::timestamptz` : "now()"}, ${q(read.model)}, ${q(file.id)}, ${q(file.name)}, ${q(attachedId)},
          ${q(residentId)}, ${q(saved ? "loaded" : "parked")}, ${q(read.text)},
          ${q(JSON.stringify(flattenFields(read.fields, typeNames)))}::jsonb,
          ${saved ? `${q(JSON.stringify(flattenFields(saved, typeNames)))}::jsonb` : "null"})
  returning id;`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ---------------------------------------------------------------------------
// Drive, the INBOX only: the environment's OAuth client (GOOGLE_OAUTH_*), the BWM account
// ---------------------------------------------------------------------------

let accessToken;
async function drive(path, init = {}, base = "https://www.googleapis.com/drive/v3") {
  if (!accessToken) {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.GOOGLE_OAUTH_CLIENT_ID ?? "",
        client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET ?? "",
        refresh_token: env.GOOGLE_OAUTH_REFRESH_TOKEN ?? "",
        grant_type: "refresh_token",
      }),
    });
    const body = await res.json();
    if (!body.access_token) throw new Error(`Google sign-in for Drive failed: ${body.error_description ?? body.error ?? res.status}`);
    accessToken = body.access_token;
  }
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);
  const res = await fetch(`${base}${path}`, { ...init, headers });
  if (!res.ok) throw new Error(`Drive ${init.method ?? "GET"} ${path.split("?")[0]} failed: ${res.status} ${await res.text()}`);
  return init.bytes ? Buffer.from(await res.arrayBuffer()) : res.json();
}

/** The staged copy's file name: the Drive id first, so it can be found again. */
const stagedName = ({ id, name }) => `${id}__${name.replace(/[<>:"/\\|?*\x00-\x1f]/g, "-")}`;

/** Once a report is loaded or parked, its local copy has no further use. */
function unstage(id) {
  if (!existsSync(STAGING)) return;
  for (const f of readdirSync(STAGING)) if (f.startsWith(`${id}__`)) rmSync(join(STAGING, f), { force: true });
}

const fileMeta = (id) => drive(`/files/${encodeURIComponent(id)}?fields=id,name,mimeType,parents,trashed,createdTime`);

async function listChildren(parentId) {
  const search = new URLSearchParams({
    q: `'${parentId}' in parents and trashed = false and mimeType != '${FOLDER_MIME}'`,
    fields: "files(id,name,mimeType,createdTime,size)",
    orderBy: "createdTime",
    pageSize: "200",
  });
  return (await drive(`/files?${search}`)).files ?? [];
}

const moveFile = (id, from, to) =>
  drive(`/files/${encodeURIComponent(id)}?addParents=${to}&removeParents=${from}&fields=id,parents`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json; charset=UTF-8" },
    body: "{}",
  });

// ---------------------------------------------------------------------------
// Dates, on the shelter's clock
// ---------------------------------------------------------------------------

const ISO = /^\d{4}-\d{2}-\d{2}$/;
function shelterToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: SHELTER_TZ }).format(new Date());
}
function isRealDate(iso) {
  if (!ISO.test(iso)) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}
function dayBefore(iso) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

async function actorId() {
  const email = value("--as");
  if (!email) fail("--as <email> is required: the person the records are created by.", 2);
  const rows = await query(`select id from auth.users where lower(email) = lower(${q(email)})`);
  if (!rows[0]) fail(`No user with the email given to --as in the ${dbName} database.`, 2);
  return rows[0].id;
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

async function stage() {
  const files = await listChildren(FOLDERS.inbox);
  mkdirSync(STAGING, { recursive: true });
  const staged = [];
  for (const { id, name, mimeType, createdTime, size } of files) {
    const entry = { id, name, mimeType, createdTime, size };
    if (mimeType.startsWith("application/vnd.google-apps.")) {
      // A Google Doc or shortcut has no bytes to download.
      staged.push({ ...entry, localPath: null, note: "not a downloadable file: ask the user for a PDF or photo" });
      continue;
    }
    const localPath = join(STAGING, stagedName(entry));
    writeFileSync(localPath, await drive(`/files/${encodeURIComponent(id)}?alt=media`, { bytes: true }));
    staged.push({ ...entry, localPath });
  }
  done({ files: staged });
}

async function lookup() {
  const names = values("--name").map((n) => n.trim()).filter(Boolean);
  const codes = values("--code").map((c) => c.trim().toUpperCase());
  const date = value("--date");
  if (!names.length && !codes.length) fail("Give at least one --name or --code.", 2);
  if (date && !isRealDate(date)) fail(`--date ${date} is not a YYYY-MM-DD date.`, 2);

  const residents = await query(`
    select r.id, r.resident_code, r.name, r.thai_name, r.other_names, r.species, r.sex,
           r.breed, r.colour, r.estimated_age_years, s.current_status, s.is_deceased
    from residents r left join resident_current_state s on s.resident_id = r.id`);

  const candidates = [];
  for (const r of residents) {
    const reasons = [];
    if (codes.includes(r.resident_code)) reasons.push("resident code");
    const others = String(r.other_names ?? "").split(/[,;/\n]/).map(normaliseName).filter(Boolean);
    for (const n of names) {
      // nearMatchReason is for near-duplicates, so it says nothing about a
      // name that is simply the same: check that first.
      const why =
        normaliseName(n) === normaliseName(r.name)
          ? "the same name"
          : nearMatchReason({ name: n, thaiName: n }, { name: r.name, thaiName: r.thai_name });
      if (why) reasons.push(`"${n}": ${why}`);
      else if (others.includes(normaliseName(n))) reasons.push(`"${n}": one of its other names`);
      else if (normaliseName(n) && normaliseName(n) === normaliseName(r.thai_name)) reasons.push(`"${n}": same Thai name`);
    }
    if (reasons.length) candidates.push({ ...r, matchedBecause: [...new Set(reasons)] });
  }

  if (date && candidates.length) {
    const ids = candidates.map((c) => q(c.id)).join(", ");
    const from = dayBefore(date);
    const visits = await query(`
      select v.id, v.resident_id, v.status, v.reason, c.name as clinic, v.clinic_id,
             to_char(v.appointment_date at time zone '${SHELTER_TZ}', 'YYYY-MM-DD HH24:MI') as at
      from clinic_visits v left join suppliers c on c.id = v.clinic_id
      where v.resident_id in (${ids}) and v.archived_at is null
        and (v.appointment_date at time zone '${SHELTER_TZ}')::date between ${q(from)} and ${q(date)}
      order by v.appointment_date`);
    const tests = await query(`
      select b.id, b.resident_id, b.date, t.name as type, b.clinic_visit_id
      from blood_tests b join blood_test_types t on t.id = b.blood_test_type_id
      where b.resident_id in (${ids}) and b.date between ${q(from)} and ${q(date)}`);
    for (const c of candidates) {
      const mine = visits.filter((v) => v.resident_id === c.id);
      c.visitsOnDayOrDayBefore = mine.filter((v) => v.at.slice(0, 10) >= from).map(({ resident_id: _r, ...v }) => v);
      // The shared rule (scripts/lib/visit-match.mjs, #obvst.t2): a visit 2-7 days off is ASKED about, never attached on a guess.
      const m = matchVisit({ visits: mine.map((v) => ({ id: v.id, clinic_id: null, day: v.at.slice(0, 10) })), day: date, daysBack: 1 });
      c.visitRule = m.status === "ask" ? { status: "ask", why: m.why, visitIds: m.visits.map((v) => v.id) } : { status: m.status, visitId: m.visit?.id };
      c.bloodTestsOnDayOrDayBefore = tests.filter((t) => t.resident_id === c.id).map(({ resident_id: _r, ...t }) => t);
    }
  }

  const clinics = await query("select s.id, s.name, d.labels->'name'->>'th' as name_th from suppliers s left join supplier_clinic_details d on d.supplier_id = s.id where s.is_vet and s.archived_at is null order by s.name");
  const types = await query("select id, name from blood_test_types order by name");
  done({ candidates, clinics, bloodTestTypes: types });
}

async function load() {
  const planPath = value("--plan");
  if (!planPath) fail("--plan <file.json> is required.", 2);
  let plan;
  try {
    plan = JSON.parse(readFileSync(planPath, "utf8"));
  } catch (e) {
    fail(`Cannot read the plan: ${e.message}`, 2);
  }
  const problems = [];
  const { file, resident: code, date, visit, tests, read, patient } = plan ?? {};
  problems.push(...readProblems(read));
  if (!patient || typeof patient !== "object" || Array.isArray(patient) || (patient.names !== undefined && !Array.isArray(patient.names))) {
    problems.push('patient is required: { "names": [...], "species", "sex" } as printed on the report; leave out what is not printed.');
  }

  if (file?.path && file?.id) problems.push("give file.id (in the inbox) or file.path (on this PC), not both.");
  if (file?.path && !existsSync(file.path)) problems.push(`there is no file at ${file.path}.`);
  if (file?.path && !LOCAL_MIME[extname(file.path).toLowerCase()]) problems.push(`${basename(file.path)} is not a PDF or a photo.`);
  if (!(file?.id || file?.path) || !file?.name) problems.push("file.name and one of file.id or file.path are required.");
  if (!isRealDate(date ?? "")) problems.push(`date "${date}" is not a real YYYY-MM-DD date.`);
  else if (date > shelterToday()) problems.push(`date ${date} is in the future.`);
  if (!Array.isArray(tests) || !tests.length) problems.push("tests must list at least one panel.");
  const choice = visitChoice(visit);
  if (!choice) problems.push("visit must be { id } or { create }, or left out when there is none.");
  if (problems.length) fail(problems.join(" "), 2);

  const actor = await actorId();

  // The resident
  const configured = scriptShelterId(env, envName);
  const matches = await query(`
    select r.id, r.resident_code, r.name, r.thai_name, r.other_names, r.species, r.sex, r.drive_folder_id, r.shelter_id, s.is_deceased
    from residents r left join resident_current_state s on s.resident_id = r.id
    where r.resident_code = ${q(String(code ?? "").toUpperCase())}${configured ? ` and r.shelter_id = ${q(configured)}` : ""}`);
  // Codes are per shelter, so one can name two animals.
  if (matches.length > 1) fail(`${code} is a resident at more than one shelter, so it cannot be told which is meant. Set ${envName === "test" ? "DEV_SHELTER_ID" : "SHELTER_ID"}.`);
  const [resident] = matches;
  if (!resident) fail(`There is no resident ${code}.`);
  if (resident.is_deceased) fail(`${resident.name} (${resident.resident_code}) is recorded as deceased, so the database locks their record. Ask the user.`);

  // Is the report about this animal? Asked, never guessed: nothing is written until a person has said yes.
  const mismatches = reportMismatches(patient, { ...resident, thaiName: resident.thai_name, otherNames: resident.other_names });
  const confirmed = String(value("--confirmed") ?? "").split(",").map((f) => f.trim()).filter(Boolean);
  const unconfirmed = mismatches.filter((m) => !confirmed.includes(m.field));
  if (unconfirmed.length) {
    const said = unconfirmed.map((m) => `${m.field}: the report says "${m.onReport}", the record says "${m.onRecord}"${m.unrecognised ? " (not a word this check knows)" : ""}`);
    fail(
      `Check this is the right animal. ${resident.name} (${resident.resident_code}) does not match the report. ${said.join("; ")}. ` +
        `Nothing was written. Ask the user; if it is the right animal, run again with --confirmed ${unconfirmed.map((m) => m.field).join(",")}.`,
    );
  }

  // The visit
  const from = dayBefore(date);
  const sameDays = await query(`
    select v.id, v.resident_id, v.archived_at, c.name as clinic,
           (v.appointment_date at time zone '${SHELTER_TZ}')::date::text as day
    from clinic_visits v left join suppliers c on c.id = v.clinic_id
    where v.resident_id = ${q(resident.id)}
      and (v.appointment_date at time zone '${SHELTER_TZ}')::date between ${q(from)} and ${q(date)}
      and v.archived_at is null`);
  let visitSql;
  let visitSummary;
  if (choice === "none") {
    visitSql = "select null::uuid as id";
    // Allowed, but shown: a dry run that lists a visit here is one to stop and look at.
    visitSummary = { none: true, visitsOnThoseDays: sameDays.map((v) => ({ id: v.id, clinic: v.clinic, day: v.day })) };
  } else if (choice === "existing") {
    if (!UUID.test(visit.id)) fail(`visit.id ${visit.id} is not an id.`);
    const [v] = await query(`
      select v.id, v.resident_id, v.archived_at, c.name as clinic,
             (v.appointment_date at time zone '${SHELTER_TZ}')::date::text as day
      from clinic_visits v left join suppliers c on c.id = v.clinic_id where v.id = ${q(visit.id)}`);
    if (!v) fail(`There is no clinic visit ${visit.id}.`);
    if (v.resident_id !== resident.id) fail(`Clinic visit ${visit.id} belongs to another resident.`);
    if (v.archived_at) fail(`Clinic visit ${visit.id} is archived.`);
    if (v.day !== date && v.day !== from) fail(`Clinic visit ${visit.id} is on ${v.day}, not ${date} or the day before.`);
    visitSql = `select ${q(v.id)}::uuid as id`;
    visitSummary = { used: v.id, clinic: v.clinic, day: v.day };
  } else {
    const { clinic, at, reason } = visit.create;
    if (sameDays.length && !argv.includes("--new-visit")) {
      fail(
        `${resident.name} already has a clinic visit on ${sameDays.map((v) => `${v.day} (${v.clinic ?? "no clinic"}, ${v.id})`).join(", ")}. ` +
          "Use it, or pass --new-visit if the user says a second visit is right.",
      );
    }
    if (!UUID.test(clinic ?? "")) fail("visit.create.clinic must be a clinic id (lookup lists them).");
    const [c] = await query(`select id, name from suppliers where is_vet and id = ${q(clinic)}`);
    if (!c) fail(`There is no clinic ${clinic}.`);
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at ?? "")) fail(`visit.create.at "${at}" must be YYYY-MM-DDTHH:MM, shelter time.`);
    const day = at.slice(0, 10);
    if (day !== date && day !== from) fail(`visit.create.at is on ${day}, not ${date} or the day before.`);
    visitSql = `insert into clinic_visits (resident_id, clinic_id, appointment_date, reason, notes, status, created_by)
      values (${q(resident.id)}, ${q(c.id)}, (${q(`${at}:00`)}::timestamp at time zone ${q(SHELTER_TZ)}), ${q(reason || "Blood test")},
              ${q(`Added by /upload-blood-work from the lab report "${file.name}".`)}, 'completed', ${q(actor)})
      returning id`;
    visitSummary = { created: true, clinic: c.name, at };
  }

  // The panels
  const allTypes = await query(`select id, name from blood_test_types where shelter_id = ${q(resident.shelter_id)}`);
  const resolved = [];
  for (const t of tests) {
    const type = allTypes.find((x) => x.name.toLowerCase() === String(t.type ?? "").trim().toLowerCase());
    if (!type) fail(`"${t.type}" is not a blood test type. The types are: ${allTypes.map((x) => x.name).join(", ")}.`);
    if (resolved.some((r) => r.type.id === type.id)) fail(`"${type.name}" is listed twice in the plan.`);
    if (t.values !== undefined && !Array.isArray(t.values)) fail(`"${type.name}": values must be a list of { name, value, unit, range }.`, 2);
    const { rows: lines, problems: faults } = toRows(t.values ?? []);
    if (faults.length) fail(`"${type.name}": ${faults.join(" ")}`, 2);
    resolved.push({ type, results: t.results ? String(t.results) : null, lines });
  }
  // #blimp t50, the other order: a test the BILL already made for this animal (no file, no results of its own) is THE test; the report attaches to it.
  const candidates = await query(`
    select b.id, b.blood_test_type_id from blood_tests b
    where b.resident_id = ${q(resident.id)} and b.date between ${q(from)} and ${q(date)}
      and (b.results is null or b.results like '${ORDERED_PREFIX}%')
      and not exists (select 1 from attachments a where a.owner_type = 'blood_test' and a.owner_id = b.id)`);
  const { matched, unmatchedCandidates } = matchBillTests(candidates, resolved.map((r) => r.type));
  const already = await query(`
    select t.name from blood_tests b join blood_test_types t on t.id = b.blood_test_type_id
    where b.resident_id = ${q(resident.id)} and b.date = ${q(date)}
      and b.blood_test_type_id in (${resolved.map((r) => q(r.type.id)).join(", ")})
      ${matched.size ? `and b.id not in (${[...matched.values()].map((id) => q(id)).join(", ")})` : ""}`);
  const newRows = resolved.filter((r) => !matched.has(r.type.id));
  const updRows = resolved.filter((r) => matched.has(r.type.id));
  if (already.length) {
    fail(`${resident.name} already has ${already.map((a) => a.name).join(" and ")} on ${date}. Has this report been loaded before? Ask the user.`);
  }

  // The file
  const local = file.path ? readFileSync(file.path) : null;
  if (local) file.id = `dev-local:${createHash("sha256").update(local).digest("hex")}`; // on live, replaced by the uploaded file's id
  const meta = local ? { name: file.name, mimeType: LOCAL_MIME[extname(file.path).toLowerCase()] } : await fileMeta(file.id);
  if (meta.trashed) fail(`The file ${file.name} is in the Drive trash.`);
  if (live && !local && !(meta.parents ?? []).includes(FOLDERS.inbox)) fail(`The file ${file.name} is no longer in the Blood Work inbox.`);

  const summary = {
    resident: `${resident.name} (${resident.resident_code})`,
    date,
    visit: visitSummary,
    tests: resolved.map((r) => r.type.name),
    values: Object.fromEntries(resolved.map((r) => [r.type.name, r.lines.length])),
    // A CBC is a table of numbers: none listed means they were not transcribed (or could not be read).
    ...(resolved.some((r) => /^cbc\b/i.test(r.type.name) && !r.lines.length) ? { warning: "A CBC with no values: list every line the report prints, unless none can be read." } : {}),
    ...(matched.size || unmatchedCandidates ? { billMadeTestsUsed: matched.size, billMadeTestsOfAnotherTypeLeftAlone: unmatchedCandidates } : {}),
    file: file.name,
    // What was compared with the record, and what the person waved through.
    patientOnReport: patient,
    ...(mismatches.length ? { confirmedMismatches: mismatches.map((m) => m.field) } : {}),
  };

  // The clinic as saved: the new visit's, or the existing one's.
  const savedFields = {
    resident: resident.resident_code,
    date,
    clinic: visitSummary.clinic,
    tests: resolved.map((r) => ({ type: r.type.name, results: r.results })),
  };
  // The name the copy gets, and the one recorded (drive-names.ts). Off production the original is attached where it is, unrenamed.
  const fileName = live ? uploadFileName({ type: resolved.map((r) => r.type.name).join(", "), originalName: meta.name, date }) : meta.name;
  const keep = (attachId) =>
    readInsert({ read: comparableRead(read, choice), file: { id: local ? attachId : file.id, name: meta.name }, actor, attachedId: attachId, residentId: resident.id, saved: savedFields, typeNames: allTypes.map((t) => t.name) });

  // Every printed value, one row each, on the test of its panel. A row already there (typed, or from the bill's test) stays as it is.
  const readAt = read.at ? `${q(read.at)}::timestamptz` : "now()";
  const lineValues = resolved.flatMap((r) =>
    r.lines.map((l) => `(${[r.type.id, l.analyte, l.printed_name, l.value, l.qualifier, l.value_text, l.unit, l.range_low, l.range_high, l.range_text].map(q).join(", ")})`),
  );
  // The tests this write made or attached to: the ones holding this file, for this animal and day.
  const written = (attachId) => `blood_tests b join attachments a on a.owner_type = 'blood_test' and a.owner_id = b.id and a.drive_file_id = ${q(attachId)}
      where b.resident_id = ${q(resident.id)} and b.date = ${q(date)}::date`;
  const valuesSql = (attachId) =>
    lineValues.length
      ? `insert into blood_test_values (shelter_id, blood_test_id, analyte, printed_name, value, qualifier, value_text, unit,
                                    range_low, range_high, range_text, value_source, read_by_model, read_at)
         select b.shelter_id, b.id, x.analyte, x.printed_name, x.value::numeric, x.qualifier, x.value_text, x.unit,
                x.range_low::numeric, x.range_high::numeric, x.range_text, 'extracted', ${q(read.model)}, ${readAt}
         from (values ${lineValues.join(", ")})
              as x(type_id, analyte, printed_name, value, qualifier, value_text, unit, range_low, range_high, range_text),
              ${written(attachId)} and b.blood_test_type_id = x.type_id::uuid
         on conflict (blood_test_id, analyte, (coalesce(unit, ''))) do nothing;`
      : "";

  // The Management API answers with the last statement's rows, so the counts stay last.
  const write = (attachId, folderUpdate) => `
    select set_config('app.actor', ${q(actor)}, true);
    ${inShelter(resident.shelter_id)}
    ${folderUpdate}
    ${keep(attachId)}
    with v as (${visitSql}),
    ${reportTestsSql({ residentId: resident.id, date, actor, newRows, updRows, matched, q })}
    insert into attachments (owner_type, owner_id, drive_file_id, file_name, date_taken, uploaded_by)
    select 'blood_test', t.id, ${q(attachId)}, ${q(fileName)}, ${q(date)}::date, ${q(actor)} from t;
    ${valuesSql(attachId)}
    select (array_agg(b.clinic_visit_id))[1] as visit_id,
           json_agg(b.id) as blood_test_ids,
           json_agg(a.id) as attachment_ids,
           (select count(*)::int from blood_test_values v2 where v2.blood_test_id in (select b.id from ${written(attachId)})) as values_on_tests
    from ${written(attachId)};`;

  if (!apply) {
    const [rows] = await query(`begin; ${write(file.id, "")} rollback;`);
    // The write really ran (every trigger fired) and was rolled back; the
    // counts say it produced what the summary promises.
    done({
      dryRun: true,
      wouldWrite: summary,
      ...(live ? { drive: await checkResidentFolder({ env, query, resident }) } : {}),
      rehearsedAndRolledBack: { bloodTests: rows?.blood_test_ids?.length ?? 0, attachments: rows?.attachment_ids?.length ?? 0, values: rows?.values_on_tests ?? 0 },
    });
    return;
  }

  if (!live) {
    const [rows] = await query(`begin; ${write(file.id, "")} commit;`);
    unstage(file.id);
    done({ wrote: summary, ...rows, drive: `${dbName}: the original was attached where it is; nothing on Drive moved` });
    return;
  }

  // Live: into the resident's folder on the shelter's own account, write, then move the original out of the inbox.
  const bytes = local ?? (await drive(`/files/${encodeURIComponent(file.id)}?alt=media`, { bytes: true }));
  const put = await driveUpload({ env, query, resident, date, fileName, mime: meta.mimeType, bytes, kind: "test" });
  let rows;
  try {
    [rows] = await query(`begin; ${write(put.id, put.folderUpdate)} commit;`);
  } catch (e) {
    await put.trash().catch(() => {});
    fail(`The database refused, so nothing was saved; the uploaded copy went to the Drive trash and the original is untouched. ${e.message}`);
  }
  if (!local) {
    await moveFile(file.id, FOLDERS.inbox, FOLDERS.loaded);
    unstage(file.id);
  }
  done({ wrote: summary, ...rows, drive: { uploadedTo: `Residents/${resident.name} (${resident.resident_code})/Medical/${date.slice(0, 4)}/${date.slice(5, 7)}${date.slice(8, 10)}`, fileId: put.id, original: local ? "left where it is on this PC" : "moved to Loaded into system" } });
}

/** The shelter a parked report belongs to: no resident says, so configuration does, and it refuses rather than picks. */
async function parkShelter() {
  const key = value("--shelter");
  const configured = scriptShelterId(env, envName);
  const rows = await query(
    key
      ? `select id, key from shelters where key = ${q(key)}`
      : configured
        ? `select id, key from shelters where id = ${q(configured)}`
        : "select id, key from shelters where archived_at is null",
  );
  if (rows.length !== 1) {
    fail(`Cannot tell which shelter this report belongs to. Pass --shelter <key>${rows.length ? `: ${rows.map((r) => r.key).join(", ")}` : ""}.`, 2);
  }
  return rows[0].id;
}

async function park() {
  const id = value("--file");
  if (!id) fail("--file <drive id> is required.", 2);
  const readPath = value("--read");
  const unreadable = argv.includes("--unreadable");
  if (!readPath === !unreadable) fail("Give --read <file.json> (what was read), or --unreadable if nobody could read the file.", 2);
  let read = null;
  if (readPath) {
    try {
      read = JSON.parse(readFileSync(readPath, "utf8"));
    } catch (e) {
      fail(`Cannot read the --read file: ${e.message}`, 2);
    }
    const problems = readProblems(read);
    if (problems.length) fail(problems.join(" "), 2);
  }
  const meta = await fileMeta(id);
  if (!(meta.parents ?? []).includes(FOLDERS.inbox)) fail(`${meta.name} is not in the Blood Work inbox.`);

  // Kept before anything moves or the local copy goes. A dry run rehearses it and rolls back.
  let readId = null;
  if (read) {
    const actor = await actorId();
    const shelter = await parkShelter();
    const insert = readInsert({ read, file: { id, name: meta.name }, actor, attachedId: null, residentId: null, saved: null, typeNames: [] });
    const [row] = await query(`begin; ${inShelter(shelter)} ${insert} ${apply ? "commit" : "rollback"};`);
    readId = apply ? row?.id : null;
  }
  if (!apply) return done({ dryRun: true, wouldMove: meta.name, to: "No match", wouldKeepRead: Boolean(read) });
  if (!live) return done({ readId, wouldMove: meta.name, drive: `${dbName}: nothing on Drive moves` });
  await moveFile(id, FOLDERS.inbox, FOLDERS.noMatch);
  unstage(id);
  done({ readId, moved: meta.name, to: "No match" });
}

async function createClinic() {
  const name = value("--name")?.trim();
  const nameTh = value("--name-th")?.trim() || null;
  if (!name) fail("--name is required.", 2);
  const actor = await actorId();
  const near = await query(`select s.id, s.name, d.labels->'name'->>'th' as name_th from suppliers s left join supplier_clinic_details d on d.supplier_id = s.id where s.is_vet and (lower(s.name) = lower(${q(name)}) or (${q(nameTh)} is not null and d.labels->'name'->>'th' = ${q(nameTh)}))`);
  if (near.length) fail(`A clinic by that name already exists: ${near.map((c) => `${c.name} (${c.id})`).join(", ")}.`);
  // A clinic is a supplier row ticked is_vet (0564, 0601). A name already on the books as a supplier is refused by the
  // unique index: tick that one on the Clinics screen instead.
  const sql = `select set_config('app.actor', ${q(actor)}, true);
    with s as (insert into suppliers (name, is_vet) values (${q(name)}, true) returning id, name, shelter_id)
    insert into supplier_clinic_details (supplier_id, shelter_id, name_th) select id, shelter_id, ${q(nameTh)} from s
      on conflict (supplier_id) do update set name_th = excluded.name_th returning supplier_id as id, name, name_th;`;
  const [row] = await query(apply ? `begin; ${sql} commit;` : `begin; ${sql} rollback;`);
  done(apply ? { created: row } : { dryRun: true, wouldCreate: { name, name_th: nameTh } });
}

async function createType() {
  const name = value("--name")?.trim();
  if (!name) fail("--name is required.", 2);
  const near = await query(`select id, name from blood_test_types where lower(name) = lower(${q(name)})`);
  if (near.length) fail(`That type already exists: ${near[0].name}.`);
  const sql = `insert into blood_test_types (name) values (${q(name)}) returning id, name;`;
  const [row] = await query(apply ? `begin; ${sql} commit;` : `begin; ${sql} rollback;`);
  done(apply ? { created: row } : { dryRun: true, wouldCreate: { name } });
}

const COMMANDS = { stage, lookup, load, park, "create-clinic": createClinic, "create-type": createType };
try {
  if (!COMMANDS[command]) fail(`Command must be one of: ${Object.keys(COMMANDS).join(", ")}.`, 2);
  await COMMANDS[command]();
} catch (e) {
  console.log(JSON.stringify({ ok: false, error: e.message }, null, 2));
  process.exitCode = e instanceof Refusal ? e.code : 1;
}
