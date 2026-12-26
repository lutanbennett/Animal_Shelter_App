// exit-ok: ends with exitWith
// Attach photos of receipts to bills that are ALREADY in the database (#blimp t67). It attaches only: it never creates a bill.
//
//   node scripts/attach-bill-photos.mjs --env uat|production --as <email> --matches <photo-matches csv> --import <import.csv> --rows <import.csv.rows.csv>
//        --photos <folder of the photos> [--limit N] [--apply]
//   DIRECT mode, for the electricity, water and held-back photos (#blimp t72), which carry their own date and amount in the matches file:
//   node scripts/attach-bill-photos.mjs --env production --as <email> --direct [--folder Pending] --matches <photo-matches csv> --photos <the Pending folder>
//        [--unmatched-list <path with PERSONAL-DATA in it>] [--apply]
//   --unmatched-list writes the photos that fit no bill, or several, for a person to check. A voided bill never receives a photo.
//
// Without --apply nothing is written and nothing is uploaded: it reads the database and prints, per photo, would-attach / already attached /
// no bill found / ambiguous / photo missing (counts only; names stay on this PC). With --apply, per photo and per bill:
//   1. the bill's own Drive folder (Finances/Bills/<yyyy>/<yyyy-mm>, the app's billFolderPath) is found or made in the SHELTER'S Drive
//      (scripts/lib/shelter-drive.mjs, NOT the environment's Google account: docs/decisions/2026-12-24-loaders-use-the-shelters-drive.md);
//   2. the file is uploaded under the name the app's own upload gives it (uploadFileName: "<yymmdd> - Bill - <original name>");
//   3. an attachments row (owner_type bill, purpose bill) is inserted, as record_attachment() would, date_taken the bill's day only when known.
// A failed insert trashes the uploaded file. A photo is moved into a "Done" folder beside its own folder only when EVERY bill it belongs to has it.
// Safe to run again: a bill that already holds a photo of that original name is "already attached" and gets nothing.
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { scriptShelterId, requireShelter } from "./lib/shelter-env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { shelterDriveAccount, driveOn } from "./lib/shelter-drive.mjs";
import { parseCsv, matchedPhotos, importRowsBySheetBill, resolvePhoto, indexBills, directPhotos, resolveDirect, unmatchedCsv } from "./lib/bill-photo-match.mjs";

const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const val = (f) => argv.flatMap((a, i) => (a === f && argv[i + 1] !== undefined ? [argv[i + 1]] : []))[0];
const apply = argv.includes("--apply");
const direct = argv.includes("--direct");
const limit = val("--limit") ? Number(val("--limit")) : Infinity;
const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const say = (o) => console.log(JSON.stringify(o, null, 2));
const die = (m, c = 2) => { say({ ok: false, error: m }); return exitWith(c); };

if (!["uat", "production"].includes(envName)) await die("--env uat or --env production is required.");
for (const f of direct ? ["--as", "--matches", "--photos"] : ["--as", "--matches", "--import", "--rows", "--photos"]) if (!val(f)) await die(`${f} is required.`);
if (val("--unmatched-list") && !/PERSONAL-DATA/.test(val("--unmatched-list"))) await die("--unmatched-list must have PERSONAL-DATA in its path (the list names receipts; it never goes in git).");
const env = loadEnv(envName);
const wrong = wrongDatabase(envName, env.NEXT_PUBLIC_SUPABASE_URL);
if (wrong) await die(wrong);
await requireShelter(env, envName);
const shelter = scriptShelterId(env, envName);
const ref = refOf(env);
async function query(statement) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, { method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query: statement }) });
  const t = await res.text();
  if (!res.ok) throw new Error((() => { try { return JSON.parse(t).message; } catch { return t; } })());
  return t ? JSON.parse(t) : [];
}
const inShelter = `select set_config('request.headers', json_build_object('x-shelter-id', ${q(shelter)})::text, true);`;

try {
  const [actor] = await query(`select id from auth.users where lower(email) = lower(${q(val("--as"))})`);
  if (!actor) throw new Error("No user with the email given to --as in this database.");

  // Direct mode (--direct [--folder Pending]): the photos carry their own date and amount, so no import/rows files are needed.
  const photos = (direct ? directPhotos(readFileSync(val("--matches"), "utf8"), val("--folder") ?? "Pending") : matchedPhotos(readFileSync(val("--matches"), "utf8"))).slice(0, limit);
  let rowsBySheet = null, importRows = null;
  if (!direct) {
    rowsBySheet = importRowsBySheetBill(readFileSync(val("--rows"), "utf8"));
    const imp = parseCsv(readFileSync(val("--import"), "utf8"));
    const head = imp[0].map((h) => h.trim());
    importRows = imp.slice(1).map((r) => ({ date: r[head.indexOf("date")], amount: r[head.indexOf("amount")] }));
  }
  const unmatched = [];

  const bills = await query(`select id, date_precision as precision, bill_date::text, bill_period::text, amount::float as amount from bills where shelter_id = ${q(shelter)} and voided_at is null`);
  const billById = new Map(bills.map((b) => [b.id, b]));
  const billIndex = indexBills(bills);
  const held = await query(`select owner_id, file_name from attachments where owner_type = 'bill' and purpose = 'bill' and shelter_id = ${q(shelter)}`);
  const hasPhoto = (billId, photo) => held.some((a) => a.owner_id === billId && (a.file_name ?? "").toLowerCase().endsWith(` - bill - ${photo}`.toLowerCase()));

  // Drive only when applying: a dry run reads the database and the local files, nothing else.
  let drive = null, account = null, names = null;
  const folders = new Map();
  if (apply) {
    account = await shelterDriveAccount({ env, query, shelterId: shelter });
    drive = driveOn(account);
    names = await import("../src/lib/google/drive-names.ts");
  }
  const folderPath = (b) => (b.precision === "day" ? [b.bill_date.slice(0, 4), b.bill_date.slice(0, 7)] : b.precision === "month" ? [b.bill_period.slice(0, 4), b.bill_period.slice(0, 7)] : b.precision === "year" ? [b.bill_period.slice(0, 4)] : ["Undated"]);
  async function folderFor(b) {
    const path = ["Finances", "Bills", ...folderPath(b)];
    const key = path.join("/");
    if (folders.has(key)) return folders.get(key);
    let parent = account.root;
    for (const part of path) parent = await drive.folder(parent, part);
    folders.set(key, parent);
    return parent;
  }

  const count = { photos: photos.length, photoMissing: 0, wouldAttach: 0, attached: 0, alreadyAttached: 0, noBillFound: 0, ambiguous: 0, noImportRow: 0, photosFullyDone: 0, photosLeft: 0, movedToDone: 0, failed: 0 };
  for (const p of photos) {
    const { photo } = p;
    const path = join(val("--photos"), photo);
    const results = direct ? resolveDirect(p, billIndex) : resolvePhoto(p.billNo, rowsBySheet, importRows, billIndex);
    for (const r of results) if (r.reason) unmatched.push({ photo, folder: direct ? (val("--folder") ?? "Pending") : "Matched", date: p.date ?? "", amount: p.amount ?? "", reason: r.reason, candidates: r.candidates, shop: p.shop ?? (p.billNo ? `sheet bill ${p.billNo}` : "") });
    const present = existsSync(path);
    if (!present) count.photoMissing++;
    let complete = present;
    for (const r of results) {
      if (r.reason === "noRow") { count.noImportRow++; complete = false; continue; }
      if (r.reason === "noBill") { count.noBillFound++; complete = false; continue; }
      if (r.reason === "ambiguous") { count.ambiguous++; complete = false; continue; }
      if (hasPhoto(r.bill, photo)) { count.alreadyAttached++; continue; }
      if (!present) { complete = false; continue; }
      if (!apply) { count.wouldAttach++; complete = false; continue; }
      let driveId = null;
      try {
        const b = billById.get(r.bill);
        const bytes = readFileSync(path);
        if (!(bytes[0] === 0xff && bytes[1] === 0xd8)) throw new Error("not a JPEG");
        const day = b.precision === "day" ? b.bill_date : b.precision === "none" ? null : b.bill_period;
        const fileName = names.uploadFileName({ type: "Bill", originalName: photo, date: day, precision: b.precision === "none" ? "unknown" : b.precision });
        driveId = await drive.upload({ parent: await folderFor(b), name: fileName, mime: "image/jpeg", bytes });
        await query(`begin; ${inShelter} insert into attachments (owner_type, owner_id, drive_file_id, file_name, date_taken, uploaded_by, purpose) values ('bill', ${q(b.id)}::uuid, ${q(driveId)}, ${q(fileName)}, ${b.precision === "day" ? q(b.bill_date) + "::date" : "null"}, ${q(actor.id)}::uuid, 'bill'); commit;`);
        held.push({ owner_id: b.id, file_name: fileName });
        count.attached++;
      } catch (e) {
        count.failed++; complete = false;
        if (driveId) { try { await drive.trash(driveId); } catch { /* best effort */ } }
        console.error(`failed for one photo: ${String(e.message).slice(0, 200)}`);
      }
    }
    if (complete) {
      count.photosFullyDone++;
      if (apply) {
        const done = join(dirname(dirname(path)), "Done");
        mkdirSync(done, { recursive: true });
        renameSync(path, join(done, photo));
        count.movedToDone++;
      }
    } else count.photosLeft++;
  }
  if (val("--unmatched-list")) writeFileSync(val("--unmatched-list"), unmatchedCsv(unmatched));
  say({ ok: true, env: envName, mode: direct ? "direct" : "matched", unmatchedListed: val("--unmatched-list") ? unmatched.length : "not asked for (--unmatched-list <file with PERSONAL-DATA in its path>)", applied: apply, account: account?.account ?? "not opened on a dry run", ...count,
    note: apply ? "A photo moves to a Done folder beside its own folder only when every bill it belongs to holds it." : "Dry run: nothing uploaded, nothing written, no file moved. photosFullyDone is what a real run would move to Done only if it also attached the wouldAttach ones." });
  await exitWith(0);
} catch (e) {
  say({ ok: false, error: e.message });
  await exitWith(1);
}
