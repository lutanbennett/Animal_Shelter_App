import test from "node:test";
import assert from "node:assert/strict";
import { readSidecar, planAccounts, billInserts } from "./lib/bills-load.mjs";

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

const row = (over) => ({ line: 2, route: "general", kindId: "k1", placeId: null, accountId: null, amount: 100, dateColumns: { bill_date: "2025-01-02", bill_period: null, date_precision: "day" }, note: "it's", coversMonth: null, ...over });
const ctx = (over) => ({ noName: new Map([[2, "true"], [3, "true"]]), vat: new Map([[2, "7.00"]]), accountIds: new Map([["new:x", "a1"]]), addedBy: "u1", ...over });

test("insert: VAT and the no-name flag are written, and the flag is never written beside an account", () => {
  const [sql] = billInserts([row({}), row({ line: 3, accountId: "new:x" })], ctx());
  assert.match(sql, /insert into general_bills .* no_name_on_receipt\) values/s);
  const [first, second] = sql.split("\n").slice(1);
  assert.match(first, /, 7, 'u1'::uuid, true\),?$/); // vat 7, flagged
  assert.match(second, /null, 'u1'::uuid, false\);$/); // named: flag false, no vat
  assert.match(second, /'a1'::uuid/); // the placeholder became the created account's id
  assert.match(first, /'it''s'/); // quotes survive
});

test("insert: a utility row carries its month and goes to its own table", () => {
  const sqls = billInserts([row({ route: "utility", coversMonth: "2025-01-01" })], ctx());
  assert.equal(sqls.length, 1);
  assert.match(sqls[0], /^insert into utility_bills .* covers_month\) values/s);
});
