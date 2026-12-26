// exit-ok: ends with exitWith
// Apply the bill corrections Lutan approved from the receipt photos (#blimp t68). A sibling of correct-bill-lines.mjs, not an extension:
// that one hard-codes two line splits by supplier and total; this one is driven by the corrections file, row by row.
//
//   node scripts/correct-bills-from-photos.mjs --env uat|production --corrections <corrections csv> [--import <import.csv>] [--rows <import.csv.rows.csv>]
//        [--apply --confirm <N>] [--probe-followers]
//
// Dry run by default: per bill it prints before -> after, the visits and deliveries that move with a date, and every row it skips and why.
// Each planned bill is also run in its own transaction that is rolled back on purpose, so a trigger or check that would refuse it shows now.
// --apply writes, ONE TRANSACTION PER BILL; --confirm must equal the number of bills the dry run said it would change.
// A bill is changed only if what it holds now is exactly what the file's "on the bill" says; a bill already holding the receipt's value
// is "already applied" and gets nothing, so a second run changes nothing.
//
// Finding a bill: the file's "bill no" is the spreadsheet row. import.csv.rows.csv maps it to the import row(s), whose amount (and date)
// were loaded; the bill is the one unvoided bill with that amount and the date the file says is "on the bill". None, or more than one,
// is reported and left. The doubled bills name both copies by id in the file itself.
import { readFileSync } from "node:fs";
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { scriptShelterId, requireShelter } from "./lib/shelter-env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { parseCsv, importRowsBySheetBill, dateKey } from "./lib/bill-photo-match.mjs";
import { doubledSql, parseCorrections, sheetDate, sameDate, showDate, voidPairing, animalMove, respread, datedFollowers } from "./lib/bill-corrections.mjs";

const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const val = (f) => argv.flatMap((a, i) => (a === f && argv[i + 1] !== undefined ? [argv[i + 1]] : []))[0];
const apply = argv.includes("--apply");
const MAIN = "C:/Development/Animal_Shelter_App/.local";
const files = {
  corrections: val("--corrections"),
  import: val("--import") ?? `${MAIN}/sheet-run-FINANCIAL-DATA/import.csv`,
  rows: val("--rows") ?? `${MAIN}/sheet-run-FINANCIAL-DATA/import.csv.rows.csv`,
};
if (!["uat", "production", "test"].includes(envName)) { console.error("--env uat, test or production is required."); await exitWith(2); }
if (!files.corrections) { console.error("--corrections <file> is required."); await exitWith(2); }
const env = loadEnv(envName);
const wrong = wrongDatabase(envName, env.NEXT_PUBLIC_SUPABASE_URL);
if (wrong) { console.error(wrong); await exitWith(2); }
await requireShelter(env, envName);
const shelter = scriptShelterId(env, envName);
const ref = projectRef(env);
async function query(sql, tries = 2) {
  try { return await query1(sql); } catch (e) { if (tries > 1 && /fetch failed/.test(e.message)) return query(sql, tries - 1); throw e; } // a network blip, never an SQL error, is tried once more
}
async function query1(sql) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, { method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query: sql }) });
  const t = await r.text();
  if (!r.ok) throw new Error((() => { try { return JSON.parse(t).message; } catch { return t; } })());
  return t ? JSON.parse(t) : [];
}
const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const inShelter = `select set_config('request.headers', json_build_object('x-shelter-id', ${q(shelter)})::text, true);`;
const REASON = "Corrected from the receipt photo, approved by Lutan 2026-12-24 (#blimp t68)";

const rows = parseCorrections(readFileSync(files.corrections, "utf8"));
const rowsBySheet = importRowsBySheetBill(readFileSync(files.rows, "utf8"));
const imp = parseCsv(readFileSync(files.import, "utf8"));
const ih = imp[0].map((x) => x.trim());
const importRow = (n) => { const r = imp[n - 1]; return r && { amount: Number(r[ih.indexOf("amount")]), date: r[ih.indexOf("date")] }; };

const bills = await query(`select b.id, b.amount::float as amount, b.date_precision as precision, b.bill_date::text as bill_date, b.bill_period::text as bill_period, b.voided_at, b.duplicate_of, b.invoice_number,
  (select json_agg(json_build_object('id', l.id, 'amount', l.amount::float, 'resident', r.resident_code, 'visit', l.clinic_visit_id, 'receipt', l.stock_receipt_id) order by l.position, l.id) from bill_lines l left join residents r on r.id = l.resident_id where l.bill_id = b.id) lines
  from bills b where b.shelter_id = ${q(shelter)}`);
const byId = new Map(bills.map((b) => [b.id, b]));
const live = bills.filter((b) => !b.voided_at);
const dateOf = (b) => ({ precision: b.precision, bill_date: b.bill_date, bill_period: b.bill_period });

/** The one unvoided bill behind a sheet bill with this amount and date, or a reason. */
function findBill(row, { amount, date, resident }) {
  const nums = rowsBySheet.get(row.sheetBill) ?? [];
  if (!nums.length) return { reason: "not in the import file (never loaded by the sheet load)" };
  const amounts = [...new Set(nums.map((n) => importRow(n)?.amount).filter((x) => x != null))];
  const want = amount ?? (amounts.length === 1 ? amounts[0] : null);
  if (want == null) return { reason: `the sheet bill was split into ${nums.length} import rows with different amounts: question` };
  const found = live.filter((b) => Math.round(b.amount * 100) === Math.round(want * 100) && (!date || sameDate(dateOf(b), date)) && (!resident || (b.lines ?? []).some((l) => l.resident === resident)));
  if (found.length === 1) return { bill: found[0] };
  return { reason: found.length ? `${found.length} bills match: question` : "no bill matches" };
}

const plan = [], skipped = [], already = [], questions = [];
for (const row of rows) {
  const tag = `bill no ${row.billNo} (${row.kind})`;
  if (row.leave) { skipped.push(`${tag}: left as it is on purpose (Lutan's list)`); continue; }
  if (!row.approved) { skipped.push(`${tag}: not approved ("${row.decision.slice(0, 40)}")`); continue; }
  try {
    if (row.kind === "date") {
      const before = sheetDate(row.before), after = sheetDate(row.after);
      if (!before || !after) { questions.push(`${tag}: a date cannot be read`); continue; }
      const f = findBill(row, { date: before });
      if (!f.bill) {
        const a = findBill(row, { date: after });
        if (a.bill) { already.push(`${tag}: already ${showDate(after)}`); continue; }
        if (/question/.test(a.reason ?? "")) { questions.push(`${tag}: no bill holds ${showDate(before)}, and ${a.reason.replace(": question", "")} hold ${showDate(after)} (most likely already applied): look before acting`); continue; }
        skipped.push(`${tag} [${row.status}]: ${f.reason} with ${showDate(before)} on this database`); continue;
      }
      plan.push({ tag, kind: "date", bill: f.bill, before, after });
    } else if (row.kind === "amount") {
      const nums = rowsBySheet.get(row.sheetBill) ?? [];
      const date = nums.length === 1 ? dateKey(importRow(nums[0])?.date) : null;
      const asDate = date && (date.precision === "day" ? { precision: "day", bill_date: date.value, bill_period: null } : { precision: date.precision, bill_date: null, bill_period: date.value });
      const f = findBill(row, { amount: Number(row.before), date: asDate });
      if (!f.bill) {
        if (findBill(row, { amount: Number(row.after), date: asDate }).bill) { already.push(`${tag}: already ${row.after}`); continue; }
        skipped.push(`${tag} [${row.status}]: ${f.reason} at ${row.before}`); continue;
      }
      const lines = respread(f.bill.lines ?? [], Number(row.after));
      if (!lines) { questions.push(`${tag}: the lines cannot be made to add up to ${row.after} without a line going below zero`); continue; }
      plan.push({ tag, kind: "amount", bill: f.bill, to: Number(row.after), lines });
    } else if (row.kind === "animal") {
      const mv = animalMove(row);
      if (!mv) { questions.push(`${tag}: the two animals cannot be read`); continue; }
      const f = findBill(row, { resident: mv.from });
      if (!f.bill) {
        if (findBill(row, { resident: mv.to }).bill) { already.push(`${tag}: already on ${mv.to}`); continue; }
        skipped.push(`${tag}: ${f.reason} with a line on ${mv.from}`); continue;
      }
      const visits = [...new Set((f.bill.lines ?? []).filter((l) => l.resident === mv.from && l.visit).map((l) => l.visit))];
      const shared = visits.length ? await query(`select l.clinic_visit_id v, count(distinct l.bill_id) n from bill_lines l join bills b on b.id = l.bill_id where b.voided_at is null and l.bill_id <> ${q(f.bill.id)} and l.clinic_visit_id in (${visits.map(q).join(",")}) group by 1`) : [];
      if (shared.length) { questions.push(`${tag}: visit(s) ${shared.map((s) => s.v).join(", ")} also carry other bills; not moved`); continue; }
      plan.push({ tag, kind: "animal", bill: f.bill, ...mv, visits });
    } else if (row.kind === "doubled") {
      const p = voidPairing(row);
      if (!p) { questions.push(`${tag}: the two bill ids or the receipt number cannot be read`); continue; }
      const loaded = byId.get(p.loaded), typed = byId.get(p.typed);
      if (!loaded || !typed) { skipped.push(`${tag}: ${!loaded ? "loaded copy" : "typed bill"} is not on this database`); continue; }
      if (loaded.voided_at) {
        if (loaded.duplicate_of === p.typed && typed.invoice_number === p.receipt) { already.push(`${tag}: already voided, receipt ${p.receipt} on the typed bill`); continue; }
        questions.push(`${tag}: the loaded copy is already voided, but not as this duplicate`); continue;
      }
      if (typed.voided_at) { questions.push(`${tag}: the typed bill is voided`); continue; }
      if (p.amount != null && Math.round(loaded.amount * 100) !== Math.round(p.amount * 100)) { questions.push(`${tag}: the loaded copy holds ${loaded.amount}, the file says ${p.amount}`); continue; }
      if (typed.invoice_number && typed.invoice_number !== p.receipt) { questions.push(`${tag}: the typed bill already has another receipt number`); continue; }
      plan.push({ tag, kind: "doubled", bill: loaded, typed, receipt: p.receipt });
    } else questions.push(`${tag}: a kind of correction this tool does not know`);
  } catch (e) { questions.push(`${tag}: ${e.message}`); }
}

// Dates: what the load made from the bill on its old day moves with it, unless another bill shares it (a question, and the bill is skipped).
async function followersOf(bill) {
  const visitIds = [...new Set((bill.lines ?? []).map((l) => l.visit).filter(Boolean))];
  const receiptIds = [...new Set((bill.lines ?? []).map((l) => l.receipt).filter(Boolean))];
  const visits = visitIds.length ? await query(`select v.id, (v.appointment_date at time zone 'Asia/Bangkok')::date::text as day,
      (select count(distinct l.bill_id) from bill_lines l join bills b on b.id = l.bill_id where l.clinic_visit_id = v.id and b.voided_at is null and l.bill_id <> ${q(bill.id)})::int as "otherBills"
      from clinic_visits v where v.id in (${visitIds.map(q).join(",")})`) : [];
  const deliveries = receiptIds.length ? await query(`select d.id, d.bill_date::text as bill_date,
      (select count(distinct l.bill_id) from bill_lines l join bills b on b.id = l.bill_id join stock_receipts r2 on r2.id = l.stock_receipt_id where r2.delivery_id = d.id and b.voided_at is null and l.bill_id <> ${q(bill.id)})::int as "otherBills"
      from stock_deliveries d where d.id in (select delivery_id from stock_receipts where id in (${receiptIds.map(q).join(",")}))`) : [];
  return { visits, deliveries };
}
// --probe-followers: read only. Runs the follower queries above on real bills that HAVE visits and deliveries, so they are exercised on any
// database, whether or not a correction in the file reaches them (on UAT none did, and a syntax fault reached production's dry run).
if (argv.includes("--probe-followers")) {
  const withVisit = live.filter((b) => (b.lines ?? []).some((l) => l.visit)).slice(0, 10);
  const withReceipt = live.filter((b) => (b.lines ?? []).some((l) => l.receipt)).slice(0, 10);
  let v = 0, d = 0;
  for (const b of [...withVisit, ...withReceipt]) { const f = await followersOf(b); v += f.visits.length; d += f.deliveries.length; if (f.visits.some((x) => !x.day || typeof x.otherBills !== "number") || f.deliveries.some((x) => !x.bill_date || typeof x.otherBills !== "number")) throw new Error("follower query returned an unexpected shape"); }
  console.log(`probe-followers: ${withVisit.length} bills with visits -> ${v} visits read; ${withReceipt.length} bills with deliveries -> ${d} deliveries read; every row had its day and otherBills. Nothing written.`);
  await exitWith(withVisit.length && withReceipt.length ? 0 : 1);
}
for (const p of plan.filter((x) => x.kind === "date")) {
  const { visits, deliveries } = await followersOf(p.bill);
  const f = datedFollowers({ visits, deliveries, oldDate: p.before, newDate: p.after });
  p.move = f.move;
  if (f.questions.length) { p.skip = true; questions.push(`${p.tag}: ${f.questions.join("; ")}`); }
}
const jobs = plan.filter((p) => !p.skip);

function sqlFor(p) {
  const id = q(p.bill.id);
  if (p.kind === "date") {
    const a = p.after, old = p.before.bill_date;
    const s = [`update bills set date_precision = ${q(a.precision)}, bill_date = ${q(a.bill_date)}::date, bill_period = ${q(a.bill_period)}::date, correction_reason = ${q(REASON)} where id = ${id};`];
    for (const v of p.move.visits) {
      s.push(`update clinic_visits set appointment_date = appointment_date + (${q(a.bill_date)}::date - ${q(old)}::date) * interval '1 day' where id = ${q(v)};`);
      for (const t of ["blood_tests", "procedures", "weight"]) s.push(`update ${t} set date = ${q(a.bill_date)}::date where clinic_visit_id = ${q(v)} and date = ${q(old)}::date;`);
      s.push(`update prescriptions set start_date = ${q(a.bill_date)}::date, end_date = case when end_date is null then null else end_date + (${q(a.bill_date)}::date - ${q(old)}::date) end where clinic_visit_id = ${q(v)} and start_date = ${q(old)}::date;`);
    }
    for (const d of p.move.deliveries) {
      s.push(`update stock_deliveries set bill_date = ${q(a.bill_date)}::date where id = ${q(d)};`);
      // The delivery's received_at and its stock_receipts rows are fixed by the database on purpose (stock_deliveries_stamp, stock_receipts_cost_only): only its bill date follows the bill.
    }
    return s.join("\n");
  }
  if (p.kind === "amount") return [`update bills set amount = ${p.to}, correction_reason = ${q(REASON)} where id = ${id};`, ...p.lines.map((l) => `update bill_lines set amount = ${l.to} where id = ${q(l.id)};`)].join("\n");
  if (p.kind === "animal") {
    const res = (c) => `(select id from residents where resident_code = ${q(c)} and shelter_id = ${q(shelter)})`;
    // The visit moves first: a bill line may only point at a visit of its own animal (bill.visit_other_resident).
    const s = [];
    for (const v of p.visits) {
      s.push(`update clinic_visits set resident_id = ${res(p.to)} where id = ${q(v)} and resident_id = ${res(p.from)};`);
      for (const t of ["blood_tests", "procedures", "prescriptions", "weight"]) s.push(`update ${t} set resident_id = ${res(p.to)} where clinic_visit_id = ${q(v)} and resident_id = ${res(p.from)};`);
    }
    s.push(`update bill_lines set resident_id = ${res(p.to)} where bill_id = ${id} and resident_id = ${res(p.from)};`, `update bills set correction_reason = ${q(REASON)} where id = ${id};`);
    return s.join("\n");
  }
  // doubled: void the loaded copy FIRST, then give the typed bill the receipt number
  return doubledSql({ loaded: p.bill.id, typed: p.typed.id, receipt: p.receipt, reason: REASON });
}
function describe(p) {
  if (p.kind === "date") return `${showDate(p.before)} -> ${showDate(p.after)}${p.move.visits.length ? `; moves visit(s) ${p.move.visits.join(", ")}` : ""}${p.move.deliveries.length ? `; moves the date of deliver(ies) ${p.move.deliveries.join(", ")} (its bill date; when the stock arrived is fixed by the database and stays)` : ""}`;
  if (p.kind === "amount") return `total ${p.bill.amount} -> ${p.to}; ${p.lines.map((l) => `line ${l.id.slice(0, 8)} ${l.from} -> ${l.to}`).join(", ")} (lines now ${(p.bill.lines ?? []).length})`;
  if (p.kind === "animal") return `lines on ${p.from} -> ${p.to}; visit(s) ${p.visits.join(", ") || "none"} and their medicines, lab tests, procedures, weights with them`;
  return `void ${p.bill.id} (duplicate_of ${p.typed.id}); typed bill gets receipt ${p.receipt}`;
}

const byKind = (k) => jobs.filter((j) => j.kind === k).length;
console.log(`env ${envName}; corrections file: ${rows.length} rows, ${rows.filter((r) => r.approved).length} approved`);
console.log(`would change ${jobs.length} bill(s): ${byKind("date")} dates, ${byKind("amount")} amounts, ${byKind("animal")} animal, ${byKind("doubled")} doubled; already applied ${already.length}; skipped ${skipped.length}; questions ${questions.length}`);
for (const j of jobs) console.log(`  CHANGE ${j.tag} bill ${j.bill.id}: ${describe(j)}`);
for (const x of already) console.log(`  ALREADY ${x}`);
for (const x of skipped) console.log(`  SKIP ${x}`);
for (const x of questions) console.log(`  QUESTION ${x}`);

let failed = 0;
if (!apply) {
  for (const j of jobs) {
    try { await query(`begin;\n${inShelter}\n${sqlFor(j)}\nset constraints all immediate;\ndo $$ begin raise exception 'DRYRUN_OK'; end $$;\nrollback;`); console.log(`  ? ${j.tag}: rehearsal did not roll back as expected`); failed++; }
    catch (e) { if (!/DRYRUN_OK/.test(e.message)) { console.log(`  REFUSED IN REHEARSAL ${j.tag}: ${e.message.slice(0, 200)}`); failed++; } }
  }
  console.log(`rehearsal: ${jobs.length - failed} of ${jobs.length} ran clean inside a rolled-back transaction. Dry run only: nothing written.`);
  if (jobs.length) console.log(`To apply: add --apply --confirm ${jobs.length}`);
} else {
  if (val("--confirm") !== String(jobs.length)) { console.error(`--confirm must equal ${jobs.length}, the number of bills this run would change.`); await exitWith(2); }
  let done = 0;
  for (const j of jobs) {
    try { await query(`begin;\n${inShelter}\n${sqlFor(j)}\ncommit;`); done++; }
    catch (e) { failed++; console.log(`  FAILED ${j.tag}: ${e.message.slice(0, 200)} (that bill rolled back; the others stand)`); }
  }
  const back = jobs.length ? await query(`select b.id, b.amount::float as amount, b.date_precision, coalesce(b.bill_date, b.bill_period)::text as d, b.voided_at is not null voided, b.duplicate_of, b.invoice_number,
      (select sum(l.amount)::float from bill_lines l where l.bill_id = b.id) lines_sum from bills b where b.id in (${[...jobs.map((j) => j.bill.id), ...jobs.filter((j) => j.typed).map((j) => j.typed.id)].map(q).join(",")})`) : [];
  console.log(`applied ${done}, failed ${failed}. Read back:`);
  for (const b of back) console.log(`  ${b.id} amount ${b.amount} lines ${b.lines_sum} ${b.date_precision} ${b.d ?? ""}${b.voided ? ` VOIDED dup_of ${b.duplicate_of}` : ""}${b.invoice_number ? ` receipt ${b.invoice_number}` : ""}`);
}
await exitWith(failed ? 1 : 0);
