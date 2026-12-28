// exit-ok: stop() exits only before any request is open
// Files payment slips on the bills Lutan matched in the v3 sheet (#slgap t11). One slip can go on several bills.
//   node scripts/load-slip-matches.mjs --sheet <path to the v3 xlsx> [--env production] [--apply] [--slips-dir <dir>]
// DRY RUN BY DEFAULT: reads the sheet and the database, prints COUNTS only, writes the not-adding-up list to .local/ of the main checkout.
// Held back: the three petrol matches of t13. --move <from>:<to> re-files one slip (t12).
// Only the MATCH column counts; the suggested column is never read. A bill is found by the hidden bill-id column, a slip by its hidden md5.
// One attachments row per bill, same slip_ref, slip_ref_both_reason filled in when a slip sits on more than one bill. A slip already filed on a
// bill the sheet does not name is left as it is. Salary slips and voided bills are skipped. The image upload is load-slips.mjs's, unchanged.
import fs from "node:fs";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { scriptShelterId, requireShelter } from "./lib/shelter-env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { slipTag, refVerdict, holdersByRef } from "./lib/slip-load.mjs";
import { readSheet, planMatchLoad, planMove, checkGroups } from "./lib/slip-match-sheet.mjs";
import { normalizeSlipRef } from "../src/lib/bills/slip-ref.ts";
import { shelterDriveAccount, driveOn } from "./lib/shelter-drive.mjs";
import { uploadFileName } from "../src/lib/google/drive-names.ts";
import { BILLS_PATH } from "../src/lib/google/drive-folders.ts";

const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : null);
const apply = argv.includes("--apply");
const MAIN = "C:/Development/Animal_Shelter_App/.local/";
const ROOT = arg("--slips-dir") ? arg("--slips-dir").replace(/\/?$/, "/") : MAIN + "slip-match-PERSONAL-DATA/";
const stop = (m) => { console.error(m); process.exit(2); };
const lit = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
if (!arg("--sheet")) stop("--sheet <path to the v3 xlsx> is required.");

const T = (v) => v == null ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === "object" ? (v.richText ? v.richText.map((x) => x.text).join("") : v.result !== undefined ? String(v.result) : "") : String(v);
const X = createRequire(import.meta.url)("exceljs");
const wb = new X.Workbook();
await wb.xlsx.readFile(arg("--sheet"));
const ws = wb.getWorksheet("Slips and bills");
const rows = [];
ws.eachRow((r, i) => {
  if (i === 1) return;
  rows.push({ row: i, group: T(r.getCell(1).value).trim(), slipAmount: T(r.getCell(5).value), slipRef: T(r.getCell(6).value).trim(), match: T(r.getCell(8).value),
    billNo: T(r.getCell(12).value).trim(), slipMd5: T(r.getCell(19).value).trim().toLowerCase(), billId: T(r.getCell(20).value).trim() });
});
const sheet = readSheet(rows);

// #slgap t13: Lutan found the slips matched to these three petrol bills were wrong; v3 still carries them, so they are never filed from it.
const LEAVE_BILLS = new Set(["c67beb12-4508-4e13-800a-d1f41e689bc1", "30864bb1-1392-4dab-99fa-2304ceaf24fc", "fa02ef8c-c4e5-418f-a14d-2c8a1b95765e"]);
// --move <from>:<to> (the sheet's bill numbers) moves the one slip the sheet matches to <to> off <from> (#slgap t12).
const moveArg = arg("--move") && /^(\d+):(\d+)$/.exec(arg("--move"));
if (argv.includes("--move") && !moveArg) stop("--move takes <from>:<to> bill numbers.");
const idOfNo = new Map(rows.filter((r) => r.billNo && r.billId).map((r) => [r.billNo, r.billId]));

const env = loadEnv(envName, fs.existsSync(`.env.deploy.${envName}`) ? "" : MAIN.replace(/\.local\/$/, ""));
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
const moveFrom = moveArg ? idOfNo.get(moveArg[1]) : null, moveTo = moveArg ? idOfNo.get(moveArg[2]) : null;
const ids = [...new Set([...sheet.slips.flatMap((s) => s.billIds), moveFrom, moveTo].filter(Boolean))];
const billRows = ids.length ? await query(`select id, bill_date::text as date, amount::float8 as amount, (voided_at is not null) as voided from public.bills where shelter_id = ${lit(shelterId)} and id in (${ids.map(lit).join(",")})`) : [];
const billState = new Map(billRows.map((b) => [b.id, { voided: b.voided, amount: b.amount, date: b.date }]));
const held = await query(`select owner_id, slip_ref, file_name from public.attachments where shelter_id = ${lit(shelterId)} and (slip_ref is not null or file_name like '%slip-%')`);
const heldByTag = new Map();
for (const h of held) for (const m of String(h.file_name ?? "").matchAll(/slip-[0-9a-f]{10}/g)) heldByTag.set(m[0], (heldByTag.get(m[0]) ?? new Set()).add(h.owner_id));
const refHolders = holdersByRef(held);
const heldRefOnly = new Set();
for (const s of sheet.slips) { const r = normalizeSlipRef(s.ref); if (r && refVerdict(refHolders.get(r) ?? [], slipTag(s.md5)) === "there" && !heldByTag.has(slipTag(s.md5))) heldRefOnly.add(s.md5); }

const driveOf = new Map();
for (const list of Object.values(JSON.parse(fs.readFileSync(ROOT + "payments-tree-PERSONAL-DATA.json", "utf8")))) for (const f of list) if (!driveOf.has(f.md5Checksum)) driveOf.set(f.md5Checksum, f);
const skipNoDay = argv.includes("--skip-no-day");
const planned = planMatchLoad({ slips: sheet.slips, billState, heldByTag, heldRefOnly, leaveBills: LEAVE_BILLS });
const counts = planned.counts;
const noDayLoads = planned.loads.filter((l) => !billState.get(l.billId).date);
if (noDayLoads.length) {
  const nd = await query(`select b.id, b.invoice_number, b.amount::float8 as amount, b.date_precision, b.bill_period::text as period, s.name as supplier from public.bills b left join public.suppliers s on s.id = b.supplier_id where b.id in (${[...new Set(noDayLoads.map((l) => l.billId))].map(lit).join(",")})`).catch((e) => [{ id: "(could not read: " + String(e.message).slice(0, 120) + ")" }]);
  console.log("bills with no day (printed on this PC only):");
  for (const b of nd) console.log("  ", JSON.stringify(b));
}
const loads = skipNoDay ? planned.loads.filter((l) => billState.get(l.billId).date) : planned.loads;
if (skipNoDay) console.log(`--skip-no-day: leaving out ${noDayLoads.length} row(s) on bills with no day`);
const noDay = loads.filter((l) => !billState.get(l.billId).date).length;
const noImage = loads.filter((l) => !driveOf.has(l.slip.md5)).length;

let move = null;
if (moveArg) {
  move = planMove({ slips: sheet.slips, fromId: moveFrom, toId: moveTo, heldByTag });
  if (move.md5 && (!billState.get(moveTo) || billState.get(moveTo).voided || !billState.get(moveTo).date)) move = { problem: "the new bill is missing, voided or has no day" };
  console.log(`move bill ${moveArg[1]} -> ${moveArg[2]}: ${move.md5 ? "1 slip to move" : move.done ? "already moved" : "NOT MOVABLE: " + move.problem}`);
  if (move.md5) console.log("  (printed on this PC only)", JSON.stringify({ from: billState.get(moveFrom), to: billState.get(moveTo), slipAmount: sheet.slips.find((s) => s.md5 === move.md5).amount }));
}

const sums = checkGroups({ slips: sheet.slips, billState });
const q = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
const listFile = MAIN + "slip-match-groups-not-adding-up-FINANCIAL-DATA.csv";
const lines = [...sums.off.map((g) => ["not adding up", g]), ...sums.part.map((g) => ["part payment (slips short of the bill, as typed)", g])]
  .map(([k, g]) => [k, g.slipTotal, g.billTotal, g.slipMd5s.join(" "), g.billIds.join(" ")].map(q).join(","));
fs.writeFileSync(listFile, "\uFEFFkind,slip total,bill total,slip md5s,bill ids\n" + lines.join("\n") + "\n");

console.log(JSON.stringify({ env: envName, matchShapes: sheet.shapes, salarySkipped: sheet.skipped.salary, cannotRead: sheet.unreadable.length, ...counts, billsAffected: new Set(loads.map((l) => l.billId)).size,
  withNoImageOnDrive: noImage, withNoBillDay: noDay, groupsAddUp: sums.ok, groupsPart: sums.part.length, groupsNotAddingUp: sums.off.length }, null, 2));
console.log("list of groups that do not add up written to the private working file (FINANCIAL-DATA)");
if (sheet.unreadable.length) console.log("cannot read, by reason:", JSON.stringify(sheet.unreadable.reduce((a, u) => ({ ...a, [u.reason]: (a[u.reason] ?? 0) + 1 }), {})));
if (sheet.unreadable.length) console.log("cannot read, sheet rows:", sheet.unreadable.map((u) => u.row).join(", "));
if (!apply) { console.log("dry run: nothing written."); await exitWith(0); }
else {
  if (noImage || noDay) stop(`${noImage} slips have no image in the Drive listing and ${noDay} bills have no day; nothing written.`);
  if (move?.problem) stop("The move cannot be made; nothing written.");
  await writeAll();
  if (move?.md5) await moveSlip();
  await exitWith(0);
}

async function moveSlip() {
  const moved = await query(`update public.attachments set owner_id = ${lit(moveTo)}, date_taken = ${lit(billState.get(moveTo).date)}
    where shelter_id = ${lit(shelterId)} and owner_type::text = 'bill' and owner_id = ${lit(moveFrom)} and purpose = 'payment_slip' and file_name like ${lit("%" + slipTag(move.md5) + "%")} returning id`);
  console.log(JSON.stringify({ moved: moved.length }));
}

async function writeAll() {
  const live = envName === "production";
  let bwm, shelterDrive;
  if (live) {
    bwm = driveOn({ clientId: env.GOOGLE_OAUTH_CLIENT_ID, clientSecret: env.GOOGLE_OAUTH_CLIENT_SECRET, refreshToken: env.GOOGLE_OAUTH_REFRESH_TOKEN });
    const account = await shelterDriveAccount({ env, query, shelterId });
    shelterDrive = { account, drive: driveOn(account) };
  }
  let written = 0, skipped = 0;
  for (const l of loads) {
    const day = billState.get(l.billId).date;
    const tag = slipTag(l.slip.md5);
    const file = driveOf.get(l.slip.md5);
    // Asked again at write time: a run that stopped half way must not double a row. Per bill, because one slip legitimately sits on several.
    const [dup] = await query(`select 1 as x from public.attachments where shelter_id = ${lit(shelterId)} and owner_id = ${lit(l.billId)} and file_name like ${lit("%" + tag + "%")} limit 1`);
    if (dup) { skipped++; continue; }
    const fileName = uploadFileName({ type: "Payment slip", originalName: `${tag}${/\.\w{2,4}$/.test(file.name) ? file.name.slice(file.name.lastIndexOf(".")) : ".jpg"}`, date: day, precision: "day" });
    let driveId = `dev-local:${l.slip.md5}:${l.billId}`;
    if (live) {
      const bytes = await bwm.bytes(`/files/${file.id}?alt=media`);
      if (createHash("md5").update(bytes).digest("hex") !== l.slip.md5) throw new Error("A downloaded slip does not match its checksum; nothing filed for it.");
      let parent = shelterDrive.account.root;
      for (const part of [...BILLS_PATH, day.slice(0, 4), day.slice(0, 7)]) parent = await shelterDrive.drive.folder(parent, part);
      driveId = await shelterDrive.drive.upload({ parent, name: fileName, mime: file.mimeType, bytes });
    }
    const reason = l.both ? "One slip pays several bills; matched by hand from the v3 sheet." : null;
    const slipRef = normalizeSlipRef(l.slip.ref) ?? null;
    try {
      await query(`insert into public.attachments (owner_type, owner_id, drive_file_id, file_name, date_taken, purpose, media_kind, shelter_id, slip_ref, slip_ref_both_reason)
        values ('bill', ${lit(l.billId)}, ${lit(driveId)}, ${lit(fileName)}, ${lit(day)}, 'payment_slip', 'photo', ${lit(shelterId)}, ${lit(slipRef)}, ${lit(reason)});`);
    } catch (err) {
      if (live) {
        const [row] = await query(`select 1 as x from public.attachments where shelter_id = ${lit(shelterId)} and drive_file_id = ${lit(driveId)} limit 1`).catch(() => [{ x: 1 }]);
        if (!row) await shelterDrive.drive.trash(driveId);
      }
      throw err;
    }
    written++;
  }
  console.log(JSON.stringify({ written, skippedAtWrite: skipped }));
}
