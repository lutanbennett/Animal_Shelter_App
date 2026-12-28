import test from "node:test";
import assert from "node:assert/strict";
(await import("node:module")).register("./test-support/resolve-hooks.mjs", import.meta.url);
const { readSidecar, readLinesSidecar, planAccounts, planMeterAccounts, billEntries, loadSql } = await import("./lib/bills-load.mjs");
const { parseReading } = await import("../src/lib/bills/meter-text.ts");
const { spreadVat } = await import("../src/lib/bills/import-bill.ts");

// Every name and figure here is invented.
test("a sidecar must match the file's row count, so files from two runs cannot be mixed", () => {
  const text = "row,no_name_on_receipt\n2,false\n3,true\n";
  assert.equal(readSidecar(text, "no_name_on_receipt", 2).get(3), "true");
  assert.throws(() => readSidecar(text, "no_name_on_receipt", 3), /re-run the converter/);
  assert.throws(() => readSidecar(text, "vat_amount", 2), /no "row" and "vat_amount"/);
});

const state = {
  suppliers: [{ id: "s1", name: "Acme" }],
  locations: [{ id: "l1", supplier_id: "s1", name: "North", branch_code: "00005", suburb: "Hang Dong" }],
  accounts: [],
};
test("accounts: made from the map, linked to the branch by its code; one the map does not know, or whose branch is not loaded, blocks", () => {
  const pairs = [{ name: "Acme", location: "North", code: "00005", suburb: "Hang Dong" }, { name: "Acme", location: "South", code: "00002", suburb: "Hang Dong" }, { name: "Acme", location: "" }];
  const p = planAccounts(pairs, ["Acme — Hang Dong, North (00005)", "Acme — Hang Dong, South (00002)", "Acme", "Unmapped"], state);
  assert.deepEqual(p.create.map((c) => [c.supplier, c.supplierLocationId]), [["Acme", "l1"], ["Acme", null]]);
  assert.deepEqual(p.missing, { label: ["Unmapped"], supplier: [], location: ["Acme — Hang Dong, South (00002)"] });
});

const row = (over) => ({ line: 2, route: "general", kindId: "k1", kindLabel: "Water", placeId: null, placeName: "", accountId: null, supplierId: null, supplierLocationId: null, remainder: false, reading: null, amount: 100, dateColumns: { bill_date: "2025-01-02", bill_period: null, date_precision: "day" }, note: "it's", coversMonth: null, ...over });
const sidecars = { noName: new Map([[2, "true"], [3, "true"]]), vat: new Map([[2, "7.00"]]) };

test("one bill with one line: VAT stated is typed on both, the no-name flag only where nobody is named", () => {
  const [a, b] = billEntries([row({}), row({ line: 3, supplierId: "s1", accountId: "new:x" })], sidecars);
  assert.equal(a.p_bill.vat_amount, 7);
  assert.equal(a.p_bill.no_name_on_receipt, true);
  assert.deepEqual(a.p_lines, [{ kind_id: "k1", amount: 100, premises_id: null, account_id: null, covers_month: null, vat_applicable: true, vat_amount: 7 }]);
  assert.equal(b.p_bill.supplier_id, "s1");
  assert.equal(b.p_bill.no_name_on_receipt, false);
  assert.equal(b.p_lines[0].account_id, null); // the supplier is on the header, and the planned account is never made
  assert.equal("vat_amount" in b.p_lines[0], false); // unstated: the kind's preset
});

test("a line nobody can fill is left to the remainder, with its kind to restore", () => {
  const [e] = billEntries([row({ line: 4, remainder: true })], sidecars);
  assert.deepEqual(e.p_lines, []);
  assert.equal(e.retype.kind_id, "k1");
  assert.match(loadSql([e]), /save_bill/);
});

test("meter accounts: two bills of one property and day are two meters, the larger reading first", () => {
  const water = (line, closing) => row({ line, route: "utility", placeId: "p", placeName: "Main", reading: parseReading(`meter 1 to ${closing}`) });
  const rows = [water(2, 50), water(3, 900)];
  let n = 0;
  const made = planMeterAccounts(rows, [], () => "a" + ++n);
  assert.deepEqual(made.map((a) => a.supplier), ["Water — Main", "Water — Main 2"]);
  assert.equal(rows[1].accountId, "a1");
  assert.equal(billEntries(rows, sidecars)[1].reading.closing_reading, 900);
});

test("readings: faces, two dated reads, units only, and nothing guessed", () => {
  assert.deepEqual(parseReading("Water meter 3884 to 3898 = 14 units"), { opening: 3884, closing: 3898, units: 14, rate: null, end: null, start: null });
  assert.deepEqual(parseReading("Water - meter 0936 read 31/08/67, 0930 read 31/07/67, 6 units used @6.00 = 36"), { opening: 930, closing: 936, units: 6, rate: 6, end: "2024-08-31", start: "2024-07-31" });
  assert.equal(parseReading("water: meter 3867 (read as written) on 30 ก.ย. 67, previous 3858 on 31 ส.ค. 67, units written as 6 = 36").opening, 3858);
  assert.equal(parseReading("Water - meter 0996 unchanged, 0 units used").closing, 996);
  assert.deepEqual(parseReading("Electricity, 52.00 units, 204.27"), { opening: null, closing: null, units: 52, rate: null, end: null, start: null });
  assert.equal(parseReading("Water meter 1, 21 units").closing, null);
  assert.equal(parseReading("two months, 12 units = 1, 14 units = 2"), null);
  assert.equal(parseReading("Electricity reconnection fee"), null);
});

// ---- split lines (#blimp t27). Invented descriptions and figures. ----
const twoLines = [{ description: "rope 2 @30 = 60", amount: 60 }, { description: "nails", amount: null }];

test("the lines sidecar: read in order, refuses a row the file lacks, a position out of order and an amount that is not one", () => {
  const ok = "row,position,description,amount\n2,1,rope,60.00\n2,2,nails,\n3,1,a,1\n";
  const m = readLinesSidecar(ok, 2);
  assert.deepEqual(m.get(2), [{ description: "rope", amount: 60 }, { description: "nails", amount: null }]);
  assert.throws(() => readLinesSidecar("row,position,description,amount\n9,1,a,1\n", 2), /never mix files/);
  assert.throws(() => readLinesSidecar("row,position,description,amount\n2,2,a,1\n", 2), /out of order/);
  assert.throws(() => readLinesSidecar("row,position,description,amount\n2,1,a,ten\n", 2), /not an amount/);
  assert.throws(() => readLinesSidecar("row,description\n", 2), /re-run the converter/);
});

test("a split bill: one line per item with the row's kind, no amount where none was given, and its remainder typed back", () => {
  const [e] = billEntries([row({ supplierId: "s1" })], { noName: new Map(), vat: new Map(), lines: new Map([[2, twoLines]]) });
  assert.deepEqual(e.p_lines.map((l) => [l.kind_id, l.description, l.amount]), [["k1", "rope 2 @30 = 60", 60], ["k1", "nails", null]]);
  assert.equal(e.p_lines.some((l) => "vat_amount" in l), false); // no VAT stated: the kind's preset, as on one line
  assert.deepEqual(e.restKind, { kind_id: "k1" });
  assert.equal(e.p_bill.note, "it's"); // the note keeps the whole description, whatever the split did
  assert.match(loadSql([e]), /was\.key = 'unallocated'/);
});

// ---- a kind per line (#blimp t51). Invented names. ----
const catalogue = [{ id: "k1", label: "Vet", archived: false }, { id: "k2", label: "Medicine", archived: false }, { id: "k3", label: "Old", archived: true }];

test("the lines sidecar takes optional columns by name, and refuses one it does not know, a repeat, or a blank heading", () => {
  const withKind = "row,position,description,amount,kind\n2,1,rope,60.00,Medicine\n2,2,nails,,\n";
  assert.deepEqual(readLinesSidecar(withKind, 2).get(2), [{ description: "rope", amount: 60, kind: "Medicine" }, { description: "nails", amount: null }]);
  assert.throws(() => readLinesSidecar("row,position,description,amount,colour\n2,1,a,1,red\n", 2), /does not know: colour/);
  assert.throws(() => readLinesSidecar("row,position,description,amount,kind,kind\n2,1,a,1,x,y\n", 2), /repeats the column kind/);
  assert.throws(() => readLinesSidecar("row,position,description,amount,\n2,1,a,1,x\n", 2), /\(blank\)/);
});

test("a line's own kind is used, a blank one falls back to the bill's, and an unknown or archived name is refused", () => {
  const lines = new Map([[2, [{ description: "a", amount: 60, kind: "Medicine" }, { description: "b", amount: 10 }]]]);
  const [e] = billEntries([row({})], { noName: new Map(), vat: new Map(), lines, kinds: catalogue });
  assert.deepEqual(e.p_lines.slice(0, 2).map((l) => l.kind_id), ["k2", "k1"]);
  for (const bad of ["Medicin", "Old"]) {
    const l = new Map([[2, [{ description: "a", amount: 1, kind: bad }]]]);
    assert.throws(() => billEntries([row({})], { noName: new Map(), vat: new Map(), lines: l, kinds: catalogue }), /cost type this shelter does not have/);
  }
  const twice = new Map([[2, [{ description: "a", amount: 1, kind: "Vet" }]]]);
  assert.throws(() => billEntries([row({})], { noName: new Map(), vat: new Map(), lines: twice, kinds: [...catalogue, { id: "k9", label: "Vet", archived: false }] }), /matches 2 types/);
  // A file with no kind column behaves as before, whether or not a catalogue was passed.
  assert.doesNotThrow(() => billEntries([row({})], { noName: new Map(), vat: new Map(), lines: new Map([[2, twoLines]]) }));
});

test("a split never rides on a remainder row, and lines over the bill are refused before anything is written", () => {
  const [r] = billEntries([row({ remainder: true })], { noName: new Map(), vat: new Map(), lines: new Map([[2, twoLines]]) });
  assert.deepEqual(r.p_lines, []);
  assert.equal(r.restKind, undefined);
  const over = new Map([[2, [{ description: "a", amount: 80 }, { description: "b", amount: 30 }]]]);
  assert.throws(() => billEntries([row({})], { noName: new Map(), vat: new Map(), lines: over }), /more than the bill/);
});

test("stated VAT is spread over the priced lines and the remainder so they add up to it to the satang", () => {
  const [e] = billEntries([row({})], { noName: new Map(), vat: new Map([[2, "7.00"]]), lines: new Map([[2, twoLines]]) });
  assert.deepEqual(e.p_lines.map((l) => l.vat_amount ?? null), [4.2, null, 2.8]);
  assert.equal(e.p_lines[2].is_unallocated, true);
  // No remainder: the last priced line takes the rounding.
  const s3 = spreadVat([{ description: "a", amount: 33.33 }, { description: "b", amount: 33.33 }, { description: "c", amount: 33.34 }], 100, 6.55);
  assert.equal(Math.round(s3.each.reduce((n, v) => n + v * 100, 0)), 655);
  assert.equal(s3.rest, 0);
});

test("linesToWrite counts the Unallocated remainder save_bill adds, so reported lines equal rows written (#blimp t47)", async () => {
  const { linesToWrite } = await import("./lib/bills-load.mjs");
  const none = { noName: new Map(), vat: new Map(), lines: new Map() };
  // One plain bill: one row. Two lines adding to the bill: two rows. Two lines short of the bill: two rows + the remainder.
  const full = new Map([[3, [{ description: "a", amount: 60 }, { description: "b", amount: 40 }]]]);
  const short = new Map([[4, [{ description: "a", amount: 30 }, { description: "b", amount: null }]]]);
  const good = [row({ line: 2 }), row({ line: 3 }), row({ line: 4 })];
  const entries = billEntries(good, { ...none, lines: new Map([...full, ...short]) });
  assert.equal(linesToWrite(good, entries), 1 + 2 + 3);
  // With a stated VAT the remainder travels as an explicit line: still one, never two.
  const [v] = billEntries([row({})], { noName: new Map(), vat: new Map([[2, "7.00"]]), lines: new Map([[2, twoLines]]) });
  assert.equal(linesToWrite([row({})], [v]), 3);
});

// ---- discount and deposit lines (#bdisc t3, #bdpst t8; schema 0543). Invented names. ----
const dk = [{ id: "k1", key: "vet", label: "Vet", archived: false }, { id: "kd", key: "discount", label: "Discount", archived: false }, { id: "kp", key: "deposit", label: "Deposit", archived: false }];

test("the lines sidecar takes a minus, and the loader allows it on a Discount or Deposit line only", () => {
  const side = "row,position,description,amount,kind,deposit_bill\n2,1,treatment,1000,Vet,\n2,2,loyalty,-100,Discount,\n";
  const m = readLinesSidecar(side, 2);
  assert.equal(m.get(2)[1].amount, -100);
  const [e] = billEntries([row({ supplierId: "s1", amount: 900 })], { noName: new Map(), vat: new Map(), lines: m, kinds: dk });
  assert.deepEqual(e.p_lines.map((l) => [l.kind_id, l.amount]), [["k1", 1000], ["kd", -100]]);
  const bad = readLinesSidecar("row,position,description,amount,kind\n2,1,x,-5,Vet\n2,2,y,10,Vet\n", 2);
  assert.throws(() => billEntries([row({ amount: 100 })], { noName: new Map(), vat: new Map(), lines: bad, kinds: dk }), /only a Discount or Deposit line may be/);
  const none = readLinesSidecar("row,position,description,amount\n2,1,x,-5\n", 2);
  assert.throws(() => billEntries([row({ amount: 100 })], { noName: new Map(), vat: new Map(), lines: none, kinds: dk }), /no cost type/);
});

test("a deposit-applied line names its deposit bill: an earlier row of the file, or a bill id; anything else is refused", () => {
  const good = [row({ line: 2, supplierId: "s1", amount: 3000 }), row({ line: 3, supplierId: "s1", amount: 700 })];
  const lines = new Map([
    [2, [{ description: "deposit", amount: 3000, kind: "Deposit" }]],
    [3, [{ description: "stay", amount: 1000, kind: "Vet" }, { description: "deposit applied", amount: -300, kind: "Deposit", depositBill: "2" }]],
  ]);
  const es = billEntries(good, { noName: new Map(), vat: new Map(), lines, kinds: dk });
  assert.equal(es[1].p_lines[1].deposit_row, 2);
  assert.match(loadSql(es), /deposit_row/);
  const later = new Map([[2, [{ description: "d", amount: -1, kind: "Deposit", depositBill: "3" }]]]);
  assert.throws(() => billEntries(good, { noName: new Map(), vat: new Map(), lines: later, kinds: dk }), /not an earlier row/);
  const id = "11111111-2222-3333-4444-555555555555";
  const byId = new Map([[3, [{ description: "d", amount: -50, kind: "Deposit", depositBill: id }]]]);
  assert.equal(billEntries(good, { noName: new Map(), vat: new Map(), lines: byId, kinds: dk })[1].p_lines[0].deposit_bill_id, id);
  const wrongKind = new Map([[3, [{ description: "d", amount: 5, kind: "Vet", depositBill: "2" }]]]);
  assert.throws(() => billEntries(good, { noName: new Map(), vat: new Map(), lines: wrongKind, kinds: dk }), /only a Deposit line may/);
});

test("a vet row planned for splitting writes its lines with the animal on each, and the same rows as linesToWrite counts", async () => {
  const { linesToWrite } = await import("./lib/bills-load.mjs");
  const lines = new Map([[2, [{ description: "x", amount: 40 }, { description: "y", amount: -5, kind: "Discount" }]]]);
  const kinds = [{ id: "kd", key: "discount", label: "Discount", archived: false }];
  const g = row({ line: 2, remainder: true, amount: 100, kindId: "kv" });
  const [e] = billEntries([g], { ...sidecars, vat: new Map(), lines, kinds, vetSplit: new Map([[2, { lineResidents: ["r1", null], rest: true }]]) });
  assert.deepEqual(e.p_lines.map((l) => l.resident_id ?? null), ["r1", null]);
  assert.equal(e.p_lines.length, 2); // save_bill adds the remainder itself
  assert.equal(linesToWrite([g], [e]), 3);
  assert.equal(e.restKind.kind_id, "kv");
  const [plain] = billEntries([g], { ...sidecars, vat: new Map(), lines, kinds });
  assert.deepEqual(plain.p_lines, []);
});

test("invoice number: the row's or its lines sheet's, one per bill; disagreement refuses that row; repeats are counted", async () => {
  const { invoiceFor, invoiceRepeats } = await import("./lib/bills-load.mjs");
  const side = { noName: new Map(), vat: new Map() };
  const e = billEntries([row({ line: 2, invoiceNumber: "A-1" }), row({ line: 3 }), row({ line: 4, supplierId: "s1", invoiceNumber: "X9" }), row({ line: 5, supplierId: "s1", invoiceNumber: "x9" })], side);
  assert.equal(e[0].p_bill.invoice_number, "A-1");
  assert.equal("invoice_number" in e[1].p_bill, false); // none: the key is absent, so nothing is cleared
  assert.deepEqual(invoiceRepeats(e), { rows: 2, groups: 1 });
  assert.equal(invoiceFor(row({ line: 6 }), [{ invoice_number: "Q1" }, { description: "x" }]), "Q1");
  assert.throws(() => invoiceFor(row({ line: 7 }), [{ invoice_number: "Q1" }, { invoice_number: "Q2" }]), /row 7/);
  assert.throws(() => invoiceFor(row({ line: 8, invoiceNumber: "Z" }), [{ invoice_number: "Q" }]), /row 8/);
  const lines = readLinesSidecar("row,position,description,amount,invoice_number\n2,1,a,40,R1\n2,2,b,60,R1\n", 2);
  assert.equal(lines.get(2)[1].invoice_number, "R1");
  assert.equal(billEntries([row({ line: 2 })], { ...side, lines }).at(0).p_bill.invoice_number, "R1");
});
test("history stamp (#blimp t56): a row with no photo is stamped history; a row that arrives with its photo is not", () => {
  const side = { noName: new Map(), vat: new Map() };
  const [bare, withPhoto] = billEntries([row({ line: 2 }), row({ line: 3, photoId: "ph-1" })], side);
  assert.equal(bare.p_bill.no_invoice_reason, "history");
  assert.equal("no_invoice_reason" in withPhoto.p_bill, false);
});

test("a reading is filed at the end of the month covered, and two for one meter and month stop the load", () => {
  const paidLate = (line, coversMonth) => row({ line, route: "utility", placeId: "p", accountId: "acc", coversMonth, dateColumns: { bill_date: "2025-09-30", bill_period: null, date_precision: "day" }, reading: parseReading("meter 1 to 5") });
  const [a, b] = billEntries([paidLate(2, "2025-07-01"), paidLate(3, "2025-08-01")], sidecars);
  assert.deepEqual([a.reading.period_end, b.reading.period_end], ["2025-07-31", "2025-08-31"]);
  assert.throws(() => billEntries([paidLate(2, "2025-08-01"), paidLate(3, "2025-08-01")], sidecars), /rows 2 and 3/);
  assert.equal(billEntries([paidLate(2, null)], sidecars)[0].reading.period_end, "2025-09-30");
  assert.doesNotMatch(loadSql([a, b]), /on conflict \(account_id, period_end\)/);
});
