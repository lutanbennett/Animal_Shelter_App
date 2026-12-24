// exit-ok: refusals throw and set process.exitCode; stop() exits only before any request is open
// Load vet visit documents (doctor's / visit reports) into the app: each becomes, or attaches to, a clinic visit.
// The database half of the /load-visit-docs skill (the /upload-blood-work shape: the skill reads, this script checks and writes).
//
//   node scripts/load-visit-docs.mjs scan --dir <folder>
//       lists the files with their sha256 (what makes a re-run idempotent). No database.
//   node scripts/load-visit-docs.mjs lookup --name "Mom" [--code R-0062] --date 2026-09-29
//       residents that match, the visits on that day, every clinic.
//   node scripts/load-visit-docs.mjs load --plan plan.json --as <email> [--apply]
//       dry run (the whole write inside begin…rollback) unless --apply.
//
// Add --env production for the live site; without it everything goes to the test database.
//
// THE PLAN: { "dir": "<folder>", "files": [ {
//    "file": "name.pdf", "type": "visit-report" | "invoice" | "blood-test" | "other",
//    "resident": "R-0062" (or leave out and give "printed_name": the remembered names answer, two animals is a question), "corrected": true (a person chose this animal for printed_name: remembered, insert only), "date": "2026-09-29",
//    "visit": left out to find the day's one visit, or { "id": "<visit>" } or { "create": { "clinic": "<suppliers.id of a clinic (is_vet)>", "at": "2026-09-29T09:17", "reason": "..." } },
//    "read": { "model": "...", "text": "<words as read>" } } ] }
// Only "visit-report" is filed. An "invoice" is for the Bills inbox (scripts/load-bills-inbox.mjs); a "blood-test" is for
// /upload-blood-work; both are listed, never filed here. Anything ambiguous comes back as a QUESTION, never a guess.
// Idempotent: a file already attached (same sha256) is skipped, so a second run makes no second visit or attachment.
//
// DRIVE: only --env production touches it: the file is uploaded to the resident's Photos/Medical/<yyyy> folder, as the app's own report
// upload does, on the Google account the APP uses for the shelter (scripts/lib/shelter-drive.mjs), never the environment's own. A dry run
// proves that account can open the folder. On test the attachment references "dev-local:<sha>".

import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import { loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { scriptShelterId, requireShelter } from "./lib/shelter-env.mjs";
import { resolveShelterZone, zoneLine } from "./lib/shelter-zone.mjs";
import { uploadFileName } from "../src/lib/google/drive-names.ts";
import { nearMatchReason, normaliseName } from "../src/lib/residents/near-names.ts";
import { resolveRememberedName, shouldLearn } from "../src/lib/residents/learned-names.ts";
import { alreadyAttachedSql, decideVisit, reportPlanProblems, reportWriteSql, visitsOnDaySql } from "./lib/visit-report-file.mjs";

const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const command = argv[0];
const values = (f) => argv.flatMap((a, i) => (a === f && argv[i + 1] !== undefined ? [argv[i + 1]] : []));
const value = (f) => values(f)[0];
const apply = argv.includes("--apply");
const live = envName === "production";

class Refusal extends Error {
  constructor(m, code) {
    super(m);
    this.code = code;
  }
}
const fail = (m, code = 1) => {
  throw new Refusal(m, code);
};
const done = (r) => console.log(JSON.stringify({ ok: true, env: envName, applied: apply, timeZone: zone, ...r }, null, 2));
const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const sha = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");
const MIME = { ".pdf": "application/pdf", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".heic": "image/heic" };

let env, projectRef, zone = "Asia/Bangkok"; // set in connect() from the shelter
async function connect() {
  env = loadEnv(envName);
  const wrong = wrongDatabase(envName, env.NEXT_PUBLIC_SUPABASE_URL);
  if (wrong) fail(wrong, 2);
  if (!env.SUPABASE_ACCESS_TOKEN) fail("SUPABASE_ACCESS_TOKEN is required.", 2);
  await requireShelter(env, envName);
  projectRef = refOf(env);
  const z = await resolveShelterZone({ argv, query, shelterId: scriptShelterId(env, envName) });
  zone = z.zone;
  console.error(zoneLine(z));
}
async function query(statement) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: statement }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error((() => { try { return JSON.parse(text).message; } catch { return text; } })() ?? text);
  return text ? JSON.parse(text) : [];
}
const inShelter = (id) => `select set_config('request.headers', json_build_object('x-shelter-id', ${q(id)})::text, true);`;

async function actorId() {
  const email = value("--as");
  if (!email) fail("--as <email> is required.", 2);
  const [r] = await query(`select id from auth.users where lower(email) = lower(${q(email)})`);
  if (!r) fail("No user with that --as email in this database.", 2);
  return r.id;
}

function scan() {
  const dir = value("--dir");
  if (!dir) fail("--dir <folder> is required.", 2);
  const files = readdirSync(dir)
    .filter((n) => statSync(join(dir, n)).isFile())
    .map((name) => ({ name, path: join(dir, name), sha256: sha(join(dir, name)), mime: MIME[extname(name).toLowerCase()] ?? "unknown" }));
  done({ files });
}

// What resident_names holds (#lrnnm t4): a name a person corrected before. Two animals for one name is a question, a deceased one is offered, marked.
async function heldNames() {
  const rows = await query(`select n.printed_name, r.id, r.name, r.resident_code, coalesce(s.is_deceased, false) as is_deceased
    from resident_names n join residents r on r.id = n.resident_id left join resident_current_state s on s.resident_id = r.id`);
  return rows.map((x) => ({ printed_name: x.printed_name, resident: { id: x.id, name: x.name, code: x.resident_code, deceased: !!x.is_deceased } }));
}

async function lookup() {
  await connect();
  const names = values("--name");
  const codes = values("--code").map((c) => c.toUpperCase());
  const date = value("--date");
  if (!names.length && !codes.length) fail("Give --name or --code.", 2);
  const rs = await query(`select r.id, r.resident_code, r.name, r.thai_name, r.other_names, r.species, s.is_deceased
    from residents r left join resident_current_state s on s.resident_id = r.id`);
  const candidates = [];
  for (const r of rs) {
    const why = [];
    if (codes.includes(r.resident_code)) why.push("resident code");
    for (const n of names) {
      if (normaliseName(n) === normaliseName(r.name)) why.push(`"${n}": the same name`);
      else {
        const m = nearMatchReason({ name: n, thaiName: n }, { name: r.name, thaiName: r.thai_name });
        if (m) why.push(`"${n}": ${m}`);
      }
    }
    if (why.length) candidates.push({ ...r, matchedBecause: why });
  }
  const held = await heldNames();
  const remembered = names.map((n) => ({ name: n, ...resolveRememberedName(n, held) }));
  if (date) for (const c of candidates) c.visitsThatDay = await query(visitsOnDaySql(c.id, date, zone));
  done({ remembered, candidates, clinics: await query("select s.id, s.name, d.labels->'name'->>'th' as name_th from suppliers s left join supplier_clinic_details d on d.supplier_id = s.id where s.is_vet and s.archived_at is null order by s.name") });
}

async function putOnDrive(resident, date, fileName, path, hash) {
  if (!live) return { id: `dev-local:${hash}`, folderUpdate: "", trash: async () => {} };
  const { driveUpload } = await import("./lib/visit-docs-drive.mjs");
  return driveUpload({ env, query, resident, date, fileName, bytes: readFileSync(path), mime: MIME[extname(path).toLowerCase()] ?? "application/octet-stream" });
}

async function load() {
  await connect();
  const planPath = value("--plan");
  if (!planPath) fail("--plan is required.", 2);
  const plan = JSON.parse(readFileSync(planPath, "utf8"));
  const actor = await actorId();
  const configured = scriptShelterId(env, envName);
  const report = [];
  let heldAll;
  for (const f of plan.files ?? []) {
    const entry = { file: f.file, judgedAs: f.type };
    report.push(entry);
    if (f.type === "invoice") { entry.result = "not filed here: send to the Bills inbox (scripts/load-bills-inbox.mjs)"; continue; }
    if (f.type === "blood-test") { entry.result = "not filed here: use /upload-blood-work"; continue; }
    if (f.type !== "visit-report") { entry.result = "not filed: type not recognised, listed for a person"; continue; }
    const path = join(plan.dir, f.file);
    const hash = sha(path);
    const probs = reportPlanProblems({ date: f.date, hash, fileName: f.file, visit: f.visit });
    if (!f.read?.text) probs.push("read.text (every word as read) is required: the document's words are not thrown away.");
    if (probs.length) { entry.result = "refused"; entry.problems = probs; continue; }
    // No animal given but a printed name: the remembered names answer, and only when they name exactly one living animal.
    if (!f.resident && f.printed_name) {
      const got = resolveRememberedName(f.printed_name, heldAll ??= await heldNames());
      if (got.status === "none") { entry.result = "refused"; entry.problems = [`no resident given and "${f.printed_name}" is not a remembered name`]; continue; }
      if (got.status === "question") { entry.result = "question"; entry.question = `"${f.printed_name}" is remembered for more than one animal: ${got.candidates.map((c) => `${c.name} (${c.code}${c.deceased ? ", deceased" : ""})`).join(" or ")}. A person must choose.`; continue; }
      if (got.status === "deceased") { entry.result = "question"; entry.question = `"${f.printed_name}" is remembered as ${got.resident.name} (${got.resident.code}), who is deceased: offered, not applied. A person must decide.`; continue; }
      f.resident = got.resident.code;
    }
    const [resident] = await query(`select r.id, r.resident_code, r.name, r.shelter_id, r.drive_folder_id, s.is_deceased
      from residents r left join resident_current_state s on s.resident_id = r.id
      where r.resident_code = ${q(String(f.resident ?? "").toUpperCase())}${configured ? ` and r.shelter_id = ${q(configured)}` : ""}`);
    if (!resident) { entry.result = "refused"; entry.problems = [`no resident ${f.resident}`]; continue; }
    if (resident.is_deceased) { entry.result = "question"; entry.question = `${resident.name} is recorded as deceased (record locked): a person must decide.`; continue; }
    const [already] = await query(alreadyAttachedSql(resident.id, hash));
    const existing = await query(visitsOnDaySql(resident.id, f.date, zone));
    const decision = decideVisit({ existing, already, visit: f.visit });
    entry.resident = `${resident.name} (${resident.resident_code})`;
    entry.date = f.date;
    entry.decision = decision.action;
    if (decision.action === "skip") { entry.result = `skipped: ${decision.reason}`; continue; }
    if (decision.action === "ask") { entry.result = "question"; entry.question = decision.question; continue; }
    if (decision.action === "create" && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(decision.create.at ?? "")) { entry.result = "question"; entry.question = "visit.create.at must be YYYY-MM-DDTHH:MM, shelter time."; continue; }
    const fileName = uploadFileName({ type: "Doctor report", originalName: f.file, date: f.date });
    if (live && !apply) entry.drive = await (await import("./lib/visit-docs-drive.mjs")).checkResidentFolder({ env, query, resident });
    const put = apply ? await putOnDrive(resident, f.date, fileName, path, hash) : { id: `dev-local:${hash}`, folderUpdate: "" };
    const sql = `select set_config('app.actor', ${q(actor)}, true); ${inShelter(resident.shelter_id)} ${put.folderUpdate}
      ${reportWriteSql({ decision, resident, actor, date: f.date, source: "/load-visit-docs", fileName, driveFileId: put.id, hash, zone, note: `Loaded from "${f.file}".` })}`;
    // A person's correction teaches the list (insert only; a name already held is left alone). The plan says "corrected": true only when a
    // person chose this animal for the printed name; the machine's own guess is never saved.
    const learn = shouldLearn(f.printed_name, resident.name, f.corrected === true);
    const learnSql = learn ? `insert into resident_names (shelter_id, printed_name, resident_id, source) values (${q(resident.shelter_id)}, ${q(String(f.printed_name).trim())}, ${q(resident.id)}, 'learned') on conflict do nothing;` : "";
    let row;
    try {
      [row] = await query(`begin; ${sql} ${learnSql} ${apply ? "commit" : "rollback"};`);
    } catch (e) {
      if (apply) await put.trash().catch(() => {});
      throw e;
    }
    entry.result = apply ? "filed" : "would file (rehearsed and rolled back)";
    if (learn) entry.remembered = `"${String(f.printed_name).trim()}" remembered as ${resident.name}${apply ? "" : " (rehearsed, rolled back)"}`;
    entry.visit = decision.action === "create" ? "new visit" : decision.visitId;
    if (apply) Object.assign(entry, { visitId: row?.visit_id, attachmentId: row?.attachment_id });
  }
  done({ files: report, questions: report.filter((r) => r.question).length });
}

try {
  const cmds = { scan, lookup, load };
  if (!cmds[command]) fail(`Command must be one of: ${Object.keys(cmds).join(", ")}.`, 2);
  await cmds[command]();
} catch (e) {
  console.log(JSON.stringify({ ok: false, error: e.message }, null, 2));
  process.exitCode = e instanceof Refusal ? e.code : 1;
}
