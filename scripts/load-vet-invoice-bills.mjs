// exit-ok: stop() exits only before any request is open
// Write a small set of vet bills read off their own invoices, split into the invoice's own lines (#bdsln t13).
//   node scripts/load-vet-invoice-bills.mjs <invoices.json> --added-by <user id> [--env uat|production] [--apply]
// Without --apply it resolves everything the file names and prints exactly what it WOULD write; nothing is written.
//
// WHY IT PRINTS AMOUNTS, unlike scripts/load-bills.mjs, which deliberately prints none: that one loads a thousand bills and its
// console would become a copy of the shelter's spend. This is a handful of bills a person is checking line by line before they are
// written, and the whole point is that they read the plan first. The DATA FILE still never goes in the repo - keep it in .local/.
//
// It writes through save_bill(), the same function the Enter a bill screen uses, as --added-by. save_bill() asks has_permission('bills.all'),
// so the card rule holds through the script: a user without the Bills card cannot load bills with it.
//
// EVERY LINE NAMES THE ANIMAL AND THE VISIT, not only the vet-fee line. Only the vet_appointment kind is forced to name an animal
// (0526:273), but a visit's cost is the sum of the standing priced lines that name it (0533) - so a bill whose other lines leave the
// visit blank would show the visit costing the vet's fee alone, and the old typed figure would not be replaced.
import { readFileSync } from "node:fs";
import { loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { scriptShelterId } from "./lib/shelter-env.mjs";

const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const apply = argv.includes("--apply");
const flag = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : undefined);
const file = argv.find((a, i) => !a.startsWith("--") && !argv[i - 1]?.startsWith("--"));
function stop(message, code = 2) {
  console.log(JSON.stringify({ ok: false, error: message }, null, 2));
  process.exit(code);
}
// --clear-cost needs no invoice file: it removes a figure rather than writing one.
const clearSpecs = argv.reduce((out, a, i) => (a === "--clear-cost" && argv[i + 1] ? [...out, argv[i + 1]] : out), []);
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
if ((!file && clearSpecs.length === 0) || !flag("--added-by")) {
  stop("usage: node scripts/load-vet-invoice-bills.mjs <invoices.json> --added-by <user id|email> [--env uat|production] [--apply]" +
       "\n   or: node scripts/load-vet-invoice-bills.mjs --clear-cost \"<animal>@<YYYY-MM-DD>\" --added-by <user id|email> [--env ...] [--apply]");
}
// --added-by takes a user id or the sign-in email, so nobody has to go hunting for a uuid in a dashboard.
let addedBy = flag("--added-by");
const addedByIsEmail = !/^[0-9a-f-]{36}$/i.test(addedBy);
if (addedByIsEmail && !addedBy.includes("@")) stop("--added-by must be a user id (uuid) or a sign-in email.");
const env = loadEnv(envName);
const wrong = wrongDatabase(envName, env.NEXT_PUBLIC_SUPABASE_URL);
if (wrong) stop(wrong);
if (!env.SUPABASE_ACCESS_TOKEN) stop("SUPABASE_ACCESS_TOKEN is required.");
const shelter = scriptShelterId(env, envName ?? "test");
if (!shelter) stop("no shelter id for this environment (DEV_SHELTER_ID / SHELTER_ID).");

async function query(statement) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${refOf(env)}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: statement }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(text);
  return text ? JSON.parse(text) : [];
}
const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
const S = `shelter_id = ${q(shelter)}`;
// Resolve an email to its user id before anything else, so a typo fails here and not half way through a load.
if (addedByIsEmail) {
  const hits = await query(`select id from auth.users where lower(email) = ${q(addedBy.trim().toLowerCase())};`);
  if (hits.length !== 1) stop(`--added-by: ${hits.length} logins have that email.`);
  addedBy = hits[0].id;
}

const satang = (n) => Math.round(Number(n) * 100);

// ---- --clear-cost: remove a typed cost from a visit that has NO bill ----
// The cost box was taken off the visit screen when bill lines became the money (#bdsln step 6), so no screen can do this.
// Clearing is allowed by the database; only setting a visit cost to a NEW figure is refused.
// IT REFUSES A VISIT THAT ALREADY HAS A LIVE PRICED BILL LINE: that figure has already stopped counting, and tidying it
// away is --finish's job, which does it alongside the receipt. Here there is no bill, so THE FIGURE IS THE ONLY COPY IN
// THE APP and clearing it loses it. The dry run prints it and the apply prints it again, so it reaches a record.
if (clearSpecs.length > 0) {
  if (file) stop("--clear-cost does not take an invoice file: it removes a figure rather than writing one.");
  const out = [];
  for (const spec of clearSpecs) {
    const at = spec.lastIndexOf("@");
    const animal = at > 0 ? spec.slice(0, at).trim() : "";
    const day = at > 0 ? spec.slice(at + 1).trim() : "";
    if (!animal || !ISO_DAY.test(day)) stop(`--clear-cost wants "<animal>@<YYYY-MM-DD>" (got ${JSON.stringify(spec)}).`);
    const people = await query(`select id, name from residents where ${S} and lower(name) = ${q(animal.toLowerCase())};`);
    if (people.length !== 1) {
      out.push({ spec, problem: `${people.length} animals have that name` });
      continue;
    }
    const visits = await query(
      `select v.id, v.cost from clinic_visits v where v.${S} and v.resident_id = ${q(people[0].id)}
         and (v.appointment_date at time zone 'Asia/Bangkok')::date = ${q(day)};`,
    );
    if (visits.length !== 1) {
      out.push({ spec, problem: `${visits.length} visits on that day` });
      continue;
    }
    const [billed] = await query(
      `select count(*)::int as n from bill_lines l join bills bb on bb.id = l.bill_id
         where l.clinic_visit_id = ${q(visits[0].id)} and l.amount is not null and bb.voided_at is null;`,
    );
    if (Number(billed?.n ?? 0) > 0) {
      out.push({ spec, problem: "a live bill already names this visit, so use --finish: that figure has already stopped counting" });
      continue;
    }
    out.push({ spec, animal: people[0].name, day, visitId: visits[0].id, costToLose: visits[0].cost });
  }
  const bad = out.filter((r) => r.problem);
  const doable = out.filter((r) => !r.problem && r.costToLose != null);
  const already = out.filter((r) => !r.problem && r.costToLose == null);
  const report = {
    step: "clear-cost",
    wouldClear: doable.map((r) => `${r.animal} ${r.day}: ${r.costToLose}`),
    alreadyClear: already.map((r) => `${r.animal} ${r.day}`),
    problems: bad,
  };
  if (!apply) {
    console.log(JSON.stringify({ ok: bad.length === 0, mode: "dry-run (nothing written)", ...report }, null, 2));
    process.exit(bad.length ? 1 : 0);
  }
  if (bad.length) stop("not applying: " + JSON.stringify(bad));
  if (doable.length === 0) stop("not applying: every visit named already has no typed cost.");
  await query(
    [
      "begin;",
      `select set_config('request.headers', json_build_object('x-shelter-id', ${q(shelter)})::text, true);`,
      `select set_config('request.jwt.claims', json_build_object('sub', ${q(addedBy)}, 'role', 'authenticated')::text, true);`,
      ...doable.map((r) => `update clinic_visits set cost = null where id = ${q(r.visitId)};`),
      "commit;",
    ].join("\n"),
  );
  const [back] = await query(`select count(*)::int as visitsStillCosted from clinic_visits where ${S} and cost is not null;`);
  console.log(JSON.stringify({ ok: true, mode: "applied", ...report, cleared: report.wouldClear, readBack: back }, null, 2));
  process.exit(0);
}


// ---- the file ----
// { "supplier": "<name>", "bills": [ { "animal": "<resident name>", "date": "YYYY-MM-DD", "total": 2100,
//   "vat": 0, "note": "...", "lines": [ { "kind": "<kind label>", "description": "...", "amount": 200 } ] } ] }
let data;
try {
  data = JSON.parse(readFileSync(file, "utf8"));
} catch (e) {
  stop(`cannot read ${file}: ${e.message}`);
}
if (!data?.supplier || !Array.isArray(data.bills) || data.bills.length === 0) stop("the file needs a supplier and at least one bill.");
for (const b of data.bills) {
  if (!b.animal || !b.date || b.total == null || !Array.isArray(b.lines) || b.lines.length === 0) {
    stop(`every bill needs animal, date, total and lines (${b.animal ?? "?"} ${b.date ?? "?"}).`);
  }
  const sum = b.lines.reduce((n, l) => n + satang(l.amount ?? 0), 0);
  if (sum > satang(b.total)) stop(`${b.animal} ${b.date}: its lines add up to more than the bill; save_bill would refuse the whole load.`);
  if (sum < satang(b.total)) stop(`${b.animal} ${b.date}: its lines are ${(satang(b.total) - sum) / 100} short of the bill. An invoice read in full leaves nothing over, so this is a reading to fix, not an Unallocated line to accept.`);
}


// ---- resolve everything the file names, before anything is written ----
const wantKinds = [...new Set(data.bills.flatMap((b) => b.lines.map((l) => l.kind)))];
const [kindRows, supplierRows, residentRows] = await Promise.all([
  query(`select id, label, parent_id, archived_at from bill_kinds where ${S};`),
  query(`select id, name from suppliers where ${S};`),
  query(`select id, name from residents where ${S};`),
]);
const byLabel = (rows, want) => rows.filter((r) => (r.label ?? r.name ?? "").trim().toLowerCase() === want.trim().toLowerCase());

// ---- --finish: the two things the load itself does not do ----
// (1) Clear the typed cost the visit used to carry. It has already stopped COUNTING, because a priced line now names the visit
//     (0533), so this is tidying a stale figure out of the record, not a correction. The box is gone from the edit screen, so
//     there is no screen that can do it. Clearing is allowed; a trigger only refuses setting it to a NEW figure.
// (2) Point the receipt at the bill as well as the visit. ONE DRIVE FILE, TWO ATTACHMENT ROWS: the visit keeps the invoice a
//     doctor opens, and the bill gains the one Expenses looks for. Nothing is moved, copied or re-uploaded.
if (argv.includes('--finish')) {
  const rows = [];
  for (const b of data.bills) {
    const hits = byLabel(residentRows, b.animal);
    if (hits.length !== 1) { rows.push({ animal: b.animal, problem: 'animal not resolved' }); continue; }
    const [v] = await query(`select v.id, v.cost from clinic_visits v where v.${S} and v.resident_id = ${q(hits[0].id)}
       and (v.appointment_date at time zone 'Asia/Bangkok')::date = ${q(b.date)};`);
    if (!v) { rows.push({ animal: b.animal, problem: 'visit not found' }); continue; }
    const [bill] = await query(`select bb.id from bills bb join bill_lines l on l.bill_id = bb.id
       where l.clinic_visit_id = ${q(v.id)} and l.amount is not null and bb.voided_at is null limit 1;`);
    if (!bill) { rows.push({ animal: b.animal, problem: 'no live bill names this visit' }); continue; }
    const att = await query(`select id, drive_file_id, file_name, sub_folder, date_taken from attachments
       where owner_type = 'clinic_visit' and owner_id = ${q(v.id)} and purpose = 'bill';`);
    const already = await query(`select drive_file_id from attachments where owner_type = 'bill' and owner_id = ${q(bill.id)};`);
    const have = new Set(already.map((a) => a.drive_file_id));
    rows.push({ animal: b.animal, visitId: v.id, billId: bill.id, typedCost: v.cost,
                receipts: att.map((a) => a.file_name), toAttach: att.filter((a) => !have.has(a.drive_file_id)), attachedAlready: already.length, att });
  }
  const bad = rows.filter((r) => r.problem);
  if (!apply) {
    console.log(JSON.stringify({ ok: bad.length === 0, mode: 'dry-run (nothing written)', step: 'finish',
      wouldClearCost: rows.filter((r) => r.typedCost != null).map((r) => `${r.animal}: ${r.typedCost}`),
      wouldAttach: rows.flatMap((r) => r.toAttach.map((a) => `${r.animal}: ${a.file_name}`)),
      noReceiptFound: rows.filter((r) => !r.problem && r.receipts.length === 0).map((r) => r.animal),
      problems: bad }, null, 2));
    process.exit(bad.length ? 1 : 0);
  }
  if (bad.length) stop('not applying: ' + JSON.stringify(bad));
  const sql = ['begin;', `select set_config('request.headers', json_build_object('x-shelter-id', ${q(shelter)})::text, true);`,
               `select set_config('request.jwt.claims', json_build_object('sub', ${q(addedBy)}, 'role', 'authenticated')::text, true);`];
  for (const r of rows) {
    if (r.typedCost != null) sql.push(`update clinic_visits set cost = null where id = ${q(r.visitId)};`);
    for (const a of r.toAttach) {
      sql.push(`select public.record_attachment('bill', ${q(r.billId)}, ${q(a.drive_file_id)}, ${q(a.file_name ?? '')},` +
               ` ${a.sub_folder ? q(a.sub_folder) : 'null'}, ${a.date_taken ? q(a.date_taken) : 'null'}, null, 'bill', 'photo');`);
    }
  }
  sql.push('commit;');
  await query(sql.join('\n'));
  const back = await query(`select (select count(*)::int from clinic_visits where ${S} and cost is not null) as visitsStillCosted,
     (select count(*)::int from attachments a join bills bb on bb.id = a.owner_id where a.owner_type = 'bill' and bb.${S}) as receiptsOnBills;`);
  console.log(JSON.stringify({ ok: true, mode: 'applied', step: 'finish',
    clearedCost: rows.filter((r) => r.typedCost != null).map((r) => r.animal),
    attached: rows.flatMap((r) => r.toAttach.map((a) => `${r.animal}: ${a.file_name}`)), readBack: back[0] }, null, 2));
  process.exit(0);
}

const missing = { kinds: [], supplier: [], animals: [], visits: [] };
const ambiguous = { kinds: [], supplier: [], animals: [], visits: [] };
const kindId = new Map();
for (const k of wantKinds) {
  const hits = byLabel(kindRows, k).filter((r) => !r.archived_at);
  if (hits.length === 0) missing.kinds.push(k);
  else if (hits.length > 1) ambiguous.kinds.push(k);
  else kindId.set(k, hits[0].id);
}
const supHits = byLabel(supplierRows, data.supplier);
if (supHits.length === 0) missing.supplier.push(data.supplier);
else if (supHits.length > 1) ambiguous.supplier.push(data.supplier);
const supplierId = supHits.length === 1 ? supHits[0].id : null;

const plan = [];
for (const b of data.bills) {
  const hits = byLabel(residentRows, b.animal);
  if (hits.length === 0) { missing.animals.push(b.animal); continue; }
  if (hits.length > 1) { ambiguous.animals.push(b.animal); continue; }
  const residentId = hits[0].id;
  const visits = await query(
    `select v.id, (v.appointment_date at time zone 'Asia/Bangkok')::date as day from clinic_visits v
      where v.${S} and v.resident_id = ${q(residentId)}
        and (v.appointment_date at time zone 'Asia/Bangkok')::date = ${q(b.date)};`,
  );
  if (visits.length === 0) { missing.visits.push(`${b.animal} ${b.date}`); continue; }
  if (visits.length > 1) { ambiguous.visits.push(`${b.animal} ${b.date}`); continue; }
  const visitId = visits[0].id;
  const [already] = await query(
    `select count(*)::int as n from bill_lines l join bills bb on bb.id = l.bill_id
      where l.clinic_visit_id = ${q(visitId)} and l.amount is not null and bb.voided_at is null;`,
  );
  plan.push({
    animal: b.animal,
    date: b.date,
    total: b.total,
    vat: b.vat ?? null,
    visitId,
    residentId,
    alreadyBilled: Number(already?.n ?? 0),
    lines: b.lines.map((l) => ({ kind: l.kind, description: l.description ?? null, amount: l.amount })),
  });
}

// A visit that already carries a priced line is not loaded again: the second bill would count twice and the first is the one on file.
const skip = plan.filter((p) => p.alreadyBilled > 0);
const toWrite = plan.filter((p) => p.alreadyBilled === 0);
const blocked =
  missing.kinds.length + missing.supplier.length + missing.animals.length + missing.visits.length +
  ambiguous.kinds.length + ambiguous.supplier.length + ambiguous.animals.length + ambiguous.visits.length;

const counts = {
  env: envName ?? "test",
  file,
  supplier: data.supplier,
  billsInFile: data.bills.length,
  wouldWrite: toWrite.length,
  linesWouldWrite: toWrite.reduce((n, p) => n + p.lines.length, 0),
  bahtWouldWrite: toWrite.reduce((n, p) => n + Number(p.total), 0),
  skippedAlreadyBilled: skip.map((p) => `${p.animal} ${p.date}`),
  missing,
  ambiguous,
  plan: toWrite.map((p) => ({
    animal: p.animal, date: p.date, total: p.total, vat: p.vat,
    lines: p.lines.map((l) => `${l.kind}: ${l.amount}${l.description ? ` (${l.description})` : ""}`),
  })),
};

if (!apply) {
  console.log(JSON.stringify({ ok: !blocked, mode: "dry-run (nothing written)", ...counts }, null, 2));
  process.exit(blocked ? 1 : 0);
}
if (blocked) stop("not applying: something the file names cannot be resolved. " + JSON.stringify({ missing, ambiguous }));
if (toWrite.length === 0) stop("not applying: every bill in the file is already on a visit that carries a priced line.");

const entries = toWrite.map((p) => ({
  p_bill: { supplier_id: supplierId, amount: p.total, vat_amount: p.vat, bill_date: p.date, bill_period: null, date_precision: "day", note: null },
  p_lines: p.lines.map((l) => ({
    kind_id: kindId.get(l.kind),
    description: l.description,
    amount: l.amount,
    resident_id: p.residentId,
    clinic_visit_id: p.visitId,
    // The invoice states the VAT. Where it states none, the line carries none and says so, rather than leaving the kind's
    // "Has VAT" preset to tick a box over an amount nobody typed - a Novel bill would then read as VAT of an unknown size.
    ...(p.vat === 0 ? { vat_applicable: false, vat_amount: 0 } : {}),
  })),
}));
const json = JSON.stringify(entries);
if (json.includes("$load$") || json.includes("$bills$")) stop("a value in the file cannot be quoted for SQL");
await query(
  [
    "begin;",
    `select set_config('request.headers', json_build_object('x-shelter-id', ${q(shelter)})::text, true);`,
    `select set_config('request.jwt.claims', json_build_object('sub', ${q(addedBy)}, 'role', 'authenticated')::text, true);`,
    `do $load$ declare x jsonb; begin
       for x in select * from jsonb_array_elements($bills$${json}$bills$::jsonb) loop
         perform public.save_bill(x -> 'p_bill', x -> 'p_lines');
       end loop;
     end $load$;`,
    "commit;",
  ].join("\n"),
);
const [back] = await query(
  `select count(*)::int as bills, sum(b.amount) as baht,
     (select count(*)::int from bill_lines l join bills bb on bb.id = l.bill_id where bb.${S} and l.clinic_visit_id is not null and bb.voided_at is null) as linesNamingAVisit
     from bills b where b.${S} and b.voided_at is null;`,
);
console.log(JSON.stringify({ ok: true, mode: "applied", ...counts, readBack: back }, null, 2));
