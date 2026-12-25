// exit-ok: stop() exits only before any request is open
// Load the converted spreadsheet as bills, one bill with one line each, written through save_bill(): category, supplier, amount, the date with its precision, the VAT the receipt states, and the
// "no name on the receipt" flag (#blimp, #bedit). The row checks are Bills -> Import's own; this adds what its template has no column for.
//   node scripts/load-bills.mjs <import.csv> --suppliers <map.csv> --added-by <user id> [--env uat|production] [--apply]
// Without --apply it reads the database and prints what it WOULD write; nothing is written. With --apply it creates the meter accounts the
// utility readings hang off, then the bills, their lines and readings, in one transaction, as --added-by (who must hold bills.all).
// --ingredients <alias,ingredient map.csv> (#blimp t49) also records a stock delivery for each split line the map reads unambiguously (ingredient,
// quantity, and a figure that reproduces the line); the bill line stays the only money. Without it the load is exactly as before. The map holds
// real description words: keep it in .local/, never commit it.
// --vet-lines (#blimp t38, needs --visits): a Vet appointment row whose animal is settled by that same rule loads its split lines, each naming the animal; any other keeps its one line.
// --fold-deposits (#blimp t57) folds each deposit row into the bill it paid (see the block below the load's checks). t29 must run with it.
// --visits (#blimp t34) also makes ONE completed 11:00 visit for a clinic receipt that names one animal matching one resident (or carries a resident_code
// in the lines file, which wins), and points the bill line at it; see scripts/lib/bills-visits.mjs. Without it the load is exactly as before.
// --blood-tests (#blimp t50, needs --visits): a line marked in the lines file's `lab` column (yes, or a blood test type's exact name) makes ONE blood test per bill, per
// animal, per day, linked to the bill's visit and costing nothing; a test already there for that animal that day (a report got first) is used instead. Counts only.
// A line the sheet gave a product (#blimp t61: product, qty, weight, unit columns) makes a delivery by that product's exact ingredient name, with or without --ingredients.
// A line the sheet names an animal for (animal_name; "No resident" = none) settles its visit's animal, and a resident_code on the line wins.
// A shop's bill names its supplier on the header, so no account is made for it.
// Reads <import.csv>.no-name.csv, <import.csv>.vat.csv and <import.csv>.lines.csv (the description split into lines, #blimp t27) beside the file (the converter writes both) and REFUSES to run without them or
// when their row counts do not match the file: a load without them would join "the receipt has no name" to "nobody has looked yet".
// A row that matches a bill already there (same supplier, day, amount) is compared on its animal: same animal too = skipped as already there; another or no animal = a
// question, held out and counted (--load-questions loads them). Both counts show in the dry run. See scripts/lib/bills-already-there.mjs.
// Suppliers and branches must already exist (scripts/load-suppliers.mjs). It refuses a shelter that already holds bills unless
// --allow-existing, because a second run would add every bill again. Prints counts only: no supplier, amount or description.
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { scriptShelterId, requireShelter } from "./lib/shelter-env.mjs";
import { resolveShelterZone, zoneLine } from "./lib/shelter-zone.mjs";
import { readPairs } from "./lib/supplier-load.mjs";
(await import("node:module")).register("./test-support/resolve-hooks.mjs", import.meta.url);
const { planVisits, visitDays } = await import("./lib/bills-visits.mjs");
const { planBloodTests } = await import("./lib/bills-bloodtests.mjs");
const { planProcedures } = await import("./lib/bills-procedures.mjs");
const { readIngredientMap, planDeliveries, mergeConfirmedAliases, purchaseSizeConversions } = await import("./lib/bills-deliveries.mjs");
const { readSidecar, readLinesSidecar, planAccounts, planMeterAccounts, billEntries, invoiceRepeats, linesToWrite, loadSql } = await import("./lib/bills-load.mjs");
const { planAlreadyThere } = await import("./lib/bills-already-there.mjs");
const { planFolds, applyFolds, foldRowsFromCsv } = await import("./lib/bills-fold.mjs");
const { parseBillImport } = await import("../src/lib/bills/import.ts");
const { parseCsv } = await import("../src/lib/csv-read.ts");
const { decodeUtf8Csv } = await import("../src/lib/csv-read.ts");
const { accountLabel } = await import("../src/lib/bills/import.ts");
const { accountSupplierText } = await import("../src/lib/suppliers/locations.ts");

const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const apply = argv.includes("--apply");
const allowExisting = argv.includes("--allow-existing");
const flag = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : undefined);
const file = argv.find((a, i) => !a.startsWith("--") && !argv[i - 1]?.startsWith("--"));
function stop(message, code = 2) {
  console.log(JSON.stringify({ ok: false, error: message }, null, 2));
  process.exit(code);
}
if (!file || !flag("--suppliers") || !flag("--added-by")) stop("usage: node scripts/load-bills.mjs <import.csv> --suppliers <map.csv> --added-by <user id> [--env uat|production] [--apply] [--allow-existing]");
const env = loadEnv(envName);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const wrong = wrongDatabase(envName, url);
if (wrong) stop(wrong);
if (!env.SUPABASE_ACCESS_TOKEN) stop("SUPABASE_ACCESS_TOKEN is required.");
await requireShelter(env, envName);
const addedBy = flag("--added-by");
if (!/^[0-9a-f-]{36}$/i.test(addedBy)) stop("--added-by must be a user id (uuid).");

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
const shelter = scriptShelterId(env, envName ?? "test");
if (!shelter) stop("no shelter id for this environment (DEV_SHELTER_ID / SHELTER_ID).");
const inShelter = `select set_config('request.headers', json_build_object('x-shelter-id', ${q(shelter)})::text, true);`;
const S = `shelter_id = ${q(shelter)}`;
const shelterZone = await resolveShelterZone({ argv, query, shelterId: shelter });
const ZONE = shelterZone.zone; // the shelter's own setting; --time-zone overrides; Bangkok only as the stated fallback
console.error(zoneLine(shelterZone));

// ---- the file and its two sidecars ----
const bytes = readFileSync(file);
const rows = parseCsv(decodeUtf8Csv(bytes).text).rows;
const body = rows.length - 1;
let noName, vat, lines;
try {
  noName = readSidecar(readFileSync(file + ".no-name.csv", "utf8"), "no_name_on_receipt", body);
  vat = readSidecar(readFileSync(file + ".vat.csv", "utf8"), "vat_amount", body);
  lines = readLinesSidecar(readFileSync(file + ".lines.csv", "utf8"), body);
} catch (e) {
  stop(String(e.message ?? e));
}
const pairs = readPairs(readFileSync(flag("--suppliers"), "utf8"));
if (pairs.length === 0) stop("the supplier map has no filled rows (0 pairs): this is the unfilled template, or the wrong file.");
const h = rows[0];
const wanted = [...new Set(rows.slice(1).map((r) => r[h.indexOf("account")]).filter(Boolean))];

// ---- the database as it is ----
const fileIngredientMap = flag("--ingredients") ? readIngredientMap(readFileSync(flag("--ingredients"), "utf8")) : null;
let ingredientMap = fileIngredientMap;
const [kinds, places, suppliers, locations, accountsRaw, [{ n: existing }], users] = await Promise.all([
  query(`select id, key, label, parent_id, behaviour, sort, archived_at from bill_kinds where ${S}`),
  query(`select id, name, archived_at from premises where ${S}`),
  query(`select id, name from suppliers where ${S}`),
  query(`select id, supplier_id, name, branch_code, suburb from supplier_locations where ${S}`),
  query(`select a.id, a.supplier, a.account_ref, a.premises_id, a.supplier_location_id, l.supplier_id, a.archived_at, l.name as l_name, l.branch_code as l_code, l.suburb as l_suburb, s.name as s_name from bill_accounts a left join supplier_locations l on l.id = a.supplier_location_id left join suppliers s on s.id = l.supplier_id where a.${S}`),
  query(`select count(*) as n from bills where ${S}`),
  query(`select id from auth.users where id = ${q(addedBy)}`),
]);
if (users.length === 0) stop("--added-by is not a user in this database.");
const existingAccounts = accountsRaw.filter((a) => !a.archived_at).map((a) => ({
  id: a.id,
  supplier: a.supplier,
  premisesId: a.premises_id,
  supplierId: a.supplier_id ?? suppliers.find((s) => s.name.trim().toLowerCase() === a.supplier.trim().toLowerCase())?.id ?? null,
  supplierLocationId: a.supplier_id ? a.supplier_location_id : null,
  label: accountLabel(accountSupplierText(a.supplier, a.s_name ? { name: a.l_name, branch_code: a.l_code, suburb: a.l_suburb, supplier: { name: a.s_name } } : null), a.account_ref),
}));
const plan = planAccounts(pairs, wanted, { suppliers, locations, accounts: existingAccounts });

// The catalogue the importer would see once the planned accounts exist (their ids are placeholders until --apply creates them).
const planned = plan.create.map((c) => ({ id: "new:" + c.label, label: c.label, premisesId: null, aliases: [], supplierId: c.supplierId, supplierLocationId: c.supplierLocationId }));
const cat = {
  kinds: kinds.map((k) => ({ id: k.id, key: k.key, label: k.label, parentId: k.parent_id, behaviour: k.behaviour, sort: k.sort, archived: k.archived_at != null })),
  places: places.filter((p) => !p.archived_at).map((p) => ({ id: p.id, name: p.name })),
  accounts: [...existingAccounts.map((a) => ({ ...a, aliases: [] })), ...planned],
  photos: [],
  mayFile: () => true,
  keepsUnallocatedKind: true,
  settlesDeposit: (line) => !!lines.get(line)?.some((l) => l.depositBill),
};
const r = parseBillImport(bytes, cat);
if (!r.ok) stop("FILE REFUSED: " + JSON.stringify(r.fault));
// --fold-deposits (#blimp t57): a deposit is a PAYMENT, not a cost. Each deposit row whose bill STATES a grand total of deposit + bill to the satang is
// folded into that bill in one step; a "deposit X, balance Y" row becomes two bills; any deposit that does not close stays as it is. See scripts/lib/bills-fold.mjs.
let foldCounts = {};
if (argv.includes("--fold-deposits")) {
  const plan = planFolds(foldRowsFromCsv(rows));
  const done = applyFolds(r.good, plan);
  r.good = done.good;
  for (const l of done.linesToForget) lines.delete(l);
  foldCounts = { depositsFoldedIntoTheirBill: done.droppedLines.length, rowsSplitIntoTwoPayments: done.newLines.length, depositsLeftAsTheirOwnRow: plan.openDeposits.length };
}
const by = {};
for (const x of r.rejects) by[x.code] = (by[x.code] ?? 0) + 1;
const meterAccounts = planMeterAccounts(r.good, existingAccounts, randomUUID);
let entries;
try {
  entries = billEntries(r.good, { noName, vat, lines, kinds: cat.kinds });
} catch (e) {
  stop(String(e.message ?? e));
}
let deliveryPlan = null;
if (ingredientMap || [...lines.values()].some((ls) => ls.some((l) => l.product))) {
  const held = await query(`select id, name, unit from diet_types where ${S}`);
  const sizes = await query(`select diet_type_id, unit, base_units_per from item_unit_conversions where item_kind = 'diet_type' and (is_purchase_unit or is_count_unit) and diet_type_id in (select id from diet_types where ${S})`);
  // #lrnnm t6: aliases a person confirmed (stock_item_names) are read first; the file only fills in what the table lacks.
  const confirmed = await query(`select n.printed_name as alias, d.name as ingredient from stock_item_names n join diet_types d on d.id = n.diet_type_id where n.item_kind = 'diet_type' and n.${S}`);
  ingredientMap = mergeConfirmedAliases(confirmed, fileIngredientMap);
  deliveryPlan = planDeliveries(r.good, entries, lines, ingredientMap ?? [], new Map(held.map((d) => [d.name.trim().toLowerCase(), { id: d.id, unit: d.unit, conv: purchaseSizeConversions(sizes.filter((s) => s.diet_type_id === d.id)) }])));
}
const vetLines = argv.includes("--vet-lines");
if (vetLines && !argv.includes("--visits")) stop("--vet-lines needs --visits: a vet bill is given its lines only when its animal and visit are settled.");
const proceduresFlag = argv.includes("--procedures");
if (proceduresFlag && !argv.includes("--visits")) stop("--procedures needs --visits: a bill-made procedure is linked to the visit the bill makes.");
const bloodTestsFlag = argv.includes("--blood-tests");
if (bloodTestsFlag && !argv.includes("--visits")) stop("--blood-tests needs --visits: a bill-made blood test is linked to the visit the bill makes.");
let visitPlan = null;
let bloodPlan = null;
let procedurePlan = null;
if (argv.includes("--visits")) {
  const [res, died, clin, vis, bt] = await Promise.all([
    query(`select id, name, resident_code from residents where ${S}`),
    query(`select ph.resident_id, (ph.start_date at time zone ${q(ZONE)})::date::text as died from placement_history ph join enclosures e on e.id = ph.enclosure_id join zones z on z.id = e.zone_id where ph.${S} and ph.end_date is null and z.name = 'Lifecycle' and e.name = 'Deceased'`),
    query(`select id from suppliers where ${S} and is_vet`),
    query(`select resident_id, clinic_id, appointment_date from clinic_visits where ${S} and archived_at is null and status <> 'cancelled'`),
    query(`select resident_id, date::text as date, clinic_visit_id from blood_tests where ${S} and clinic_visit_id is null`),
  ]);
  const diedOn = new Map(died.map((d) => [d.resident_id, d.died]));
  visitPlan = planVisits({
    good: r.good, entries, lines,
    kindKeys: new Map(kinds.map((k) => [k.id, k.key])),
    residents: res.map((x) => ({ id: x.id, name: x.name, code: x.resident_code, diedOn: diedOn.get(x.id) ?? null })),
    clinics: new Set(clin.map((c) => c.id)),
    visits: visitDays(vis, ZONE),
    bloodTests: bt,
    today: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10),
    splitLines: vetLines,
  });
  // --vet-lines: a settled vet bill is rebuilt as a split bill (each line naming its animal), then given back what the planners attached to its first build.
  // (#blimp t38 passed this to planVisits and billEntries but the loader never wired the flag, so --visits stopped on an undefined name; wired 2026-12-21.)
  if (vetLines) {
    const vetSplit = new Map(r.good.map((g, i) => [g.line, entries[i].vetSplit]).filter(([, v]) => v));
    const rebuilt = billEntries(r.good, { noName, vat, lines, kinds: cat.kinds, vetSplit });
    entries = rebuilt.map((e, i) => Object.assign(e, Object.fromEntries(["visit", "moreVisits", "vetSplit", "restToAnimal", "deliveries"].filter((k) => entries[i][k] !== undefined).map((k) => [k, entries[i][k]]))));
  }
  if (bloodTestsFlag) {
    const [types, allTests] = await Promise.all([
      query(`select id, name from blood_test_types where ${S}`),
      query(`select resident_id, date::text as date from blood_tests where ${S}`),
    ]);
    bloodPlan = planBloodTests({ good: r.good, entries, lines, types, tests: allTests });
    if (bloodPlan.typeFailures.length) stop("the lab column names no blood test type (use yes, or a type's exact name) at row(s): " + bloodPlan.typeFailures.join(", "));
  }
  if (proceduresFlag) {
    const [ptypes, existing] = await Promise.all([
      query(`select id, name from procedure_types where ${S}`),
      query(`select resident_id, procedure_type_id, date::text as date from procedures where ${S}`),
    ]);
    procedurePlan = planProcedures({ good: r.good, entries, lines, types: ptypes, existing, deceased: diedOn });
    if (procedurePlan.typeFailures.length) stop("the procedure column names no procedure type (use a type's exact name) at row(s): " + procedurePlan.typeFailures.join(", "));
  }
  if (visitPlan.codeFailures.length) stop("a resident code in the lines file matches no resident, at row(s): " + visitPlan.codeFailures.join(", "));
}
// #bfind t4: compare with the bills already there. Same supplier, day, amount AND animal = already there, skipped. Same supplier, day and amount
// with another or no animal = a QUESTION: held out of the load and counted (--load-questions loads them after a person has looked), never decided silently.
const thereRows = await query(`select b.supplier_id, b.bill_date::text as bill_date, b.amount, coalesce(array_agg(distinct l.resident_id) filter (where l.resident_id is not null), '{}') as animals from bills b left join bill_lines l on l.bill_id = b.id where b.${S} and b.voided_at is null and b.date_precision = 'day' group by b.id`);
const there = planAlreadyThere(entries, thereRows);
const loadQuestions = argv.includes("--load-questions");
const held = new Set([...there.alreadyThere, ...(loadQuestions ? [] : there.questions)]);
const keptIdx = entries.map((_, i) => i).filter((i) => !held.has(i));
const keptRows = new Set(keptIdx.map((i) => entries[i].row));
for (const i of keptIdx) for (const pl of entries[i].p_lines ?? []) if (pl.deposit_row && !keptRows.has(pl.deposit_row)) stop(`row ${entries[i].row} names row ${pl.deposit_row} as its deposit, and that row is already there or held as a question: load them together or fix the file`);
const splitGood = r.good.filter((g) => lines.has(g.line));
const utility = r.good.filter((g) => g.route === "utility");
const counts = {
  rows: r.total,
  wouldWrite: r.good.length,
  totalBaht: r.good.reduce((n, g) => n + Math.round(g.amount * 100), 0) / 100,
  ...foldCounts,
  rejected: r.rejects.length,
  rejectsByReason: by,
  unallocatedKeepingKind: r.good.filter((g) => g.remainder).length,
  utilityRows: utility.length,
  utilityWithBothFaces: utility.filter((g) => g.reading?.opening != null && g.reading?.closing != null).length,
  utilityWithUnitsOnly: utility.filter((g) => g.reading && g.reading.closing == null).length,
  utilityWithNoReading: utility.filter((g) => !g.reading).length,
  readingsToWrite: entries.filter((e) => e.reading).length,
  meterAccountsToCreate: meterAccounts.length,
  accountsWithoutAPairInTheMap: plan.missing.label.length,
  accountsWhoseSupplierIsNotLoaded: plan.missing.supplier.length,
  accountsWhoseBranchIsNotLoaded: plan.missing.location.length,
  withVat: r.good.filter((g) => vat.get(g.line)).length,
  billsWithSplitLines: splitGood.filter((g) => !g.remainder).length,
  splitLinesToWrite: splitGood.filter((g) => !g.remainder).reduce((n, g) => n + lines.get(g.line).length, 0),
  splitLinesWithAmount: splitGood.filter((g) => !g.remainder).reduce((n, g) => n + lines.get(g.line).filter((l) => l.amount != null).length, 0),
  // Every bill_lines row the load writes: split lines + the one line of each unsplit bill + each bill's Unallocated remainder (t47).
  linesToWriteInAll: linesToWrite(keptIdx.map((i) => r.good[i]), keptIdx.map((i) => entries[i])),
  splitKeptOneLineAsRemainderRow: splitGood.filter((g) => g.remainder).length,
  billsWithAnInvoiceNumber: entries.filter((e) => e.p_bill.invoice_number).length,
  billsToStampAsHistory: entries.filter((e) => e.p_bill.no_invoice_reason === "history").length,
  billsRepeatingASuppliersNumber: invoiceRepeats(entries).rows,
  invoiceNumbersRepeatedBySameSupplier: invoiceRepeats(entries).groups,
  flaggedNoName: entries.filter((e) => e.p_bill.no_name_on_receipt).length,
  billsAlreadyInThisShelter: Number(existing),
  rowsAlreadyThereSkipped: there.alreadyThere.length,
  rowsThatMatchOneAlreadyThereButNotItsAnimal_question: there.questions.length,
  questionsHeldOut: loadQuestions ? 0 : there.questions.length,
  rowsToLoad: keptIdx.length,
  ...(visitPlan ? { visitsToCreate: visitPlan.creates, visitsToAttachTo: visitPlan.attaches, bloodTestsWithNoVisitToLink: visitPlan.testsToLink, bloodTestsNearButLeftAlone: visitPlan.testsNear, vetRowsConsidered: visitPlan.considered, noVisitBecause: visitPlan.notBecause, ...(vetLines ? { vetBillsGivenLines: visitPlan.splitBills, vetLinesWritten: visitPlan.splitLines, vetBillsWithLinesKeptAtOneLine: Object.values(visitPlan.splitStays).reduce((n, c) => n + c, 0), vetKeptAtOneLineBecause: visitPlan.splitStays } : {}) } : {}),
  ...(procedurePlan ? { billsWithProcedures: procedurePlan.billsMarked, proceduresToCreate: procedurePlan.creates, proceduresMatchedToAnExistingOne: procedurePlan.matched, procedureLeftAloneBecause: procedurePlan.leftAlone } : {}),
  ...(bloodPlan ? { billsWithLabLines: bloodPlan.billsMarked, bloodTestsToCreate: bloodPlan.creates, bloodTestsMatchedToAnExistingOne: bloodPlan.matched, bloodTestsNearButLeftAlone_lab: bloodPlan.near, labLinesLeftAloneBecause: bloodPlan.leftAlone } : {}),
  ...(deliveryPlan ? { stockDeliveries: deliveryPlan.deliveries, billsWithDeliveries: deliveryPlan.billsWithDeliveries, deliveryReadingByCategory: deliveryPlan.byCategory, deliveryWouldReadIfTheIngredientWereHeld: deliveryPlan.wouldDeliverIfTheIngredientWereHeld, deliveryAmbiguousBecause: deliveryPlan.ambiguousReasons } : {}),
};
const blocked = plan.missing.label.length + plan.missing.supplier.length + plan.missing.location.length > 0;
if (apply) {
  if (blocked) stop("not applying: some suppliers the file names cannot be found. " + JSON.stringify(counts));
  if (Number(existing) > 0 && !allowExisting) stop(`not applying: this shelter already holds ${existing} bills, and a second run would add every one again (--allow-existing to override).`);
  await query([
    "begin;", inShelter,
    // save_bill() asks who is saving, and stamps them on the bill.
    `select set_config('request.jwt.claims', json_build_object('sub', ${q(addedBy)}, 'role', 'authenticated')::text, true);`,
    ...meterAccounts.map((c) => `insert into bill_accounts (id, supplier, premises_id) values (${q(c.id)}, ${q(c.supplier)}, ${q(c.premisesId)});`),
    loadSql(keptIdx.map((i) => entries[i]), addedBy, ZONE),
    "commit;",
  ].join("\n"));
  const [back] = await query(`select count(*)::int as bills, sum(amount) as baht, (select count(*)::int from bill_lines where ${S}) as lines, (select count(*)::int from stock_receipts where ${S} and delivery_id is not null) as receipts, (select count(*)::int from meter_readings where ${S} and bill_line_id is not null) as readings from bills where ${S} and voided_at is null`);
  counts.readBack = back;
  if (back.lines !== counts.linesToWriteInAll + 0 && Number(existing) === 0) stop(`lines reported (${counts.linesToWriteInAll}) do not equal rows written (${back.lines}).`);
}
console.log(JSON.stringify({ ok: true, mode: apply ? "applied" : "dry-run (nothing written)", env: envName ?? "test", timeZone: ZONE, ...counts }, null, 2));
process.exit(0);
