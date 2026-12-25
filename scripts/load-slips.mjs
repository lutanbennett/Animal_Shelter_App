// exit-ok: stop() exits only before any request is open
// Files the Director's payment screenshots as payment slips on the loaded bills (#bphfl t10).
//   node scripts/load-slips.mjs [--env production] [--apply] [--limit N]
// Without --apply it reads the database and prints COUNTS only (matched, unmatched, already there, no reference); nothing is written.
// The slips were read by scripts/read-slips.mjs (.local/slip-match-PERSONAL-DATA/slips-read-PERSONAL-DATA.csv); their images sit on the BWM
// Drive account (the environment's own GOOGLE_OAUTH_*). A match is the t6 ladder over the bills IN THE DATABASE (same day and amount), never the CSV.
// A slip is written as an attachments row, purpose payment_slip, carrying slip_ref (t16); public.slip_ref_exists() is asked first and a slip with
// no reference is found again by the slip-<md5> tag in its file name, so a second run adds nothing. Two images with one reference BOTH load, the
// second with slip_ref_both_reason set. Production: the image is copied into the shelter's own Drive (Finances/Bills/<yyyy>/<yyyy-mm>), as the app does.
// Dev: the row references "dev-local:<md5>" and no file moves. The slips with no bill go to a private working file (#slgap's input).
import fs from "node:fs";
import { loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { scriptShelterId, requireShelter } from "./lib/shelter-env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { createHash } from "node:crypto";
import { planSlipLoad, slipTag, refVerdict, holdersByRef } from "./lib/slip-load.mjs";
import { classify, payeesFromBills } from "./lib/slip-review.mjs";
import { shelterDriveAccount, driveOn } from "./lib/shelter-drive.mjs";
import { uploadFileName } from "../src/lib/google/drive-names.ts";
import { BILLS_PATH } from "../src/lib/google/drive-folders.ts";

const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const apply = argv.includes("--apply");
const limit = argv.includes("--limit") ? Number(argv[argv.indexOf("--limit") + 1]) : Infinity;
const ROOT = argv.includes("--slips-dir") ? argv[argv.indexOf("--slips-dir") + 1].replace(/\/?$/, "/") : "C:/Development/Animal_Shelter_App/.local/slip-match-PERSONAL-DATA/"; // --slips-dir: invented rows for a proof
const UNMATCHED = ROOT + "slips-unmatched-PERSONAL-DATA.csv";
const lit = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const stop = (m) => { console.error(m); process.exit(2); };

function parseCsv(t) {
  const rows = []; let f = [], c = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true; else if (ch === ",") { f.push(c); c = ""; } else if (ch === "\n") { f.push(c); rows.push(f); f = []; c = ""; } else if (ch !== "\r") c += ch;
  }
  if (c || f.length) { f.push(c); rows.push(f); }
  return rows;
}
const r0 = parseCsv(fs.readFileSync(ROOT + "slips-read-PERSONAL-DATA.csv", "utf8").replace(/^\uFEFF/, ""));
const head = r0[0];
const slips = r0.slice(1).filter((x) => x.length >= head.length).map((x) => Object.fromEntries(head.map((k, i) => [k, x[i]]))).map((s) => ({
  key: s.md5, md5: s.md5, amount: s.amount, date: s.date, payee: s.payee_raw || s.account, note: s.note_raw || s.description, bank: s.bank, txn: s.transaction_id, year: s.year,
}));
const driveOf = new Map();
for (const list of Object.values(JSON.parse(fs.readFileSync(ROOT + "payments-tree-PERSONAL-DATA.json", "utf8")))) for (const f of list) if (!driveOf.has(f.md5Checksum)) driveOf.set(f.md5Checksum, f);

const env = loadEnv(envName);
const wrong = wrongDatabase(envName, env.NEXT_PUBLIC_SUPABASE_URL);
if (wrong) stop(wrong);
if (!env.SUPABASE_ACCESS_TOKEN) stop("SUPABASE_ACCESS_TOKEN is required.");
await requireShelter(env, envName);
const shelterId = scriptShelterId(env, envName);
const ref = refOf(env);
async function query(statement) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, { method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query: statement }) });
  const text = await res.text();
  if (!res.ok) throw new Error((() => { try { return JSON.parse(text).message; } catch { return text; } })() ?? text);
  return text ? JSON.parse(text) : [];
}

// The bills in this database, as the matcher wants them. Day-precision bills only (a month or year bill has no day to match).
const bills = (await query(`select b.id, b.bill_date::text as date, b.amount::float8 as amount, coalesce(s.name, '') as supplier from public.bills b left join public.suppliers s on s.id = b.supplier_id and s.shelter_id = b.shelter_id
  where b.shelter_id = ${lit(shelterId)} and b.voided_at is null and b.date_precision = 'day' and b.bill_date is not null`))
  .map((b) => ({ id: b.id, date: b.date, amount: b.amount, supplierId: b.supplier, coversMonth: "", kind: "", place: "", desc: "" }));
const held = await query(`select slip_ref, file_name from public.attachments where shelter_id = ${lit(shelterId)} and (slip_ref is not null or file_name like '%slip-%')`);
const heldRefs = holdersByRef(held);
const heldTags = new Set(held.flatMap((h) => [...String(h.file_name ?? "").matchAll(/slip-[0-9a-f]{10}/g)].map((m) => m[0])));
// The authority on "already there" for a reference is the database function the app itself asks; the set above only saves a round trip, so confirm each one it did not know.
const { loads, counts } = planSlipLoad({ slips, bills, heldRefs, heldTags });
const todo = loads.slice(0, limit);
const missingFile = todo.filter((l) => !driveOf.has(l.slip.md5)).length;
console.log(JSON.stringify({ env: envName, bills: bills.length, ...counts, toWriteNow: todo.length, withNoImageOnDrive: missingFile }, null, 2));

// The slips with no bill: a private working file for #slgap. Dates, amounts and payees live there, never in the console.
const { rows } = classify({ slips: slips.map((s) => ({ ...s, txn: "" })), bills, payees: payeesFromBills(bills, slips) });
const loaded = new Set(loads.map((l) => l.slip.md5));
const q = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
if (apply) {
  fs.writeFileSync(UNMATCHED, "\uFEFFdate,payee,amount,note,bank,transaction_id,place,why,md5\n" + rows.filter((r) => !loaded.has(r.slip.md5) && !heldTags.has(slipTag(r.slip.md5)) && !(r.place === "matched")).map((r) => [r.slip.date, r.slip.payee, r.slip.amount, r.slip.note, r.slip.bank, r.slip.txn, r.place, r.why, r.slip.md5].map(q).join(",")).join("\n") + "\n");
  console.log("unmatched slips written to the private working file (PERSONAL-DATA)");
}
if (!apply) console.log("dry run: nothing written.");
else await writeAll();
await exitWith(0);

async function writeAll() {
if (missingFile) stop(`${missingFile} matched slips have no image in the Drive listing; nothing written.`);
const live = envName === "production";
let bwm, shelterDrive;
if (live) {
  bwm = driveOn({ clientId: env.GOOGLE_OAUTH_CLIENT_ID, clientSecret: env.GOOGLE_OAUTH_CLIENT_SECRET, refreshToken: env.GOOGLE_OAUTH_REFRESH_TOKEN });
  const account = await shelterDriveAccount({ env, query, shelterId });
  shelterDrive = { account, drive: driveOn(account) };
}
const billDay = new Map(bills.map((b) => [b.id, b.date]));
let written = 0, skipped = 0;
const seen = new Set();
for (const l of todo) {
  const day = billDay.get(l.billId);
  const tag = slipTag(l.slip.md5);
  // Asked again at write time, one slip at a time: a run that stopped half way, or the app filing the same slip, must not double it.
  let both = l.keepBoth;
  if (l.ref) {
    const holders = await query(`select file_name from public.attachments where shelter_id = ${lit(shelterId)} and slip_ref = public.normalize_slip_ref(${lit(l.ref)}) and (purpose = 'payment_slip' or owner_type::text = 'bill_inbox')`);
    const v = refVerdict(holders, tag); // the same rule as the plan; slip_ref_exists() answers only yes/no and cannot tell a second image from the same slip
    if (v === 'there') { skipped++; continue; }
    if (v === 'second') both = true;
  }
  const [dup] = await query(`select 1 as x from public.attachments where shelter_id = ${lit(shelterId)} and file_name like ${lit("%" + tag + "%")} limit 1`);
  if (dup) { skipped++; continue; }
  if (l.ref && seen.has(l.ref)) both = true;
  const file = driveOf.get(l.slip.md5);
  const fileName = uploadFileName({ type: "Payment slip", originalName: `${tag}${/\.\w{2,4}$/.test(file.name) ? file.name.slice(file.name.lastIndexOf(".")) : ".jpg"}`, date: day, precision: "day" });
  let driveId = `dev-local:${l.slip.md5}`;
  if (live) {
    const bytes = await bwm.bytes(`/files/${file.id}?alt=media`); // throws with the status on a 401/403/404, never a body filed as the slip
    if (createHash('md5').update(bytes).digest('hex') !== String(l.slip.md5).toLowerCase()) throw new Error('A downloaded slip does not match its checksum; nothing filed for it.');
    let parent = shelterDrive.account.root;
    for (const part of [...BILLS_PATH, day.slice(0, 4), day.slice(0, 7)]) parent = await shelterDrive.drive.folder(parent, part);
    driveId = await shelterDrive.drive.upload({ parent, name: fileName, mime: file.mimeType, bytes });
  }
  try {
    await query(`insert into public.attachments (owner_type, owner_id, drive_file_id, file_name, date_taken, purpose, media_kind, shelter_id, slip_ref, slip_ref_both_reason)
      values ('bill', ${lit(l.billId)}, ${lit(driveId)}, ${lit(fileName)}, ${lit(day)}, 'payment_slip', 'photo', ${lit(shelterId)}, ${lit(l.ref)}, ${both ? lit("Two images carry this reference; loaded together by the bulk slip load, to be confirmed by a person.") : "null"});`);
  } catch (err) {
    // The insert failed after the upload: never leave an orphan copy, but never trash an image a row already points at (the answer may have been lost, not the write).
    if (live) {
      const [row] = await query(`select 1 as x from public.attachments where shelter_id = ${lit(shelterId)} and drive_file_id = ${lit(driveId)} limit 1`).catch(() => [{ x: 1 }]);
      if (!row) await shelterDrive.drive.trash(driveId);
    }
    throw err;
  }
  if (l.ref) seen.add(l.ref);
  written++;
}
console.log(JSON.stringify({ written, skippedAtWrite: skipped }));
}

