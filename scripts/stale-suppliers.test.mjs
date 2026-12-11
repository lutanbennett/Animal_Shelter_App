import test from "node:test";
import assert from "node:assert/strict";
import { decide, planFor, REFERENCES } from "./lib/stale-suppliers.mjs";

const rows = [
  { id: "a", name: "PetMart", created_at: "2026-11-02 13:16", archived: false },
  { id: "b", name: "Makro", created_at: "2026-11-02 13:16", archived: false },
  { id: "c", name: " namping ", created_at: "2026-11-02 13:22", archived: true },
  { id: "d", name: "Twin", created_at: "2026-11-02 14:00", archived: false },
  { id: "e", name: "TWIN", created_at: "2026-12-11 10:14", archived: false },
];
const nothing = () => [];
const stock = (id) =>
  id === "b" ? [{ table: "stock_receipts", column: "supplier_id", onDelete: "SET NULL: the receipt forgets its supplier", rows: 4 }] : [];

test("a row nothing points at is deleted", () => {
  const d = decide({ wanted: "PetMart", rows, refs: nothing });
  assert.equal(d.go, true);
  assert.equal(d.id, "a");
  assert.match(d.verdict, /^delete: nothing points at it$/);
});

test("the name is matched case-folded and trimmed, and the row's own spelling is reported", () => {
  const d = decide({ wanted: "Namping", rows, refs: nothing });
  assert.equal(d.go, true);
  assert.equal(d.id, "c");
  assert.equal(d.name, " namping ", "the verdict names the row as the database spells it, not as it was asked for");
  assert.equal(d.archived, true);
});

test("a name no row carries is skipped, never guessed at", () => {
  const d = decide({ wanted: "Nothing Like This", rows, refs: nothing });
  assert.equal(d.go, false);
  assert.match(d.verdict, /no supplier of that name/);
  assert.equal(d.id, undefined);
});

test("TWO ROWS SHARING A NAME ARE REFUSED, so the wrong row cannot be the one that goes", () => {
  const d = decide({ wanted: "twin", rows, refs: nothing });
  assert.equal(d.go, false);
  assert.match(d.verdict, /2 rows share that name/);
  assert.match(d.verdict, /rename one first/);
  assert.equal(d.id, undefined, "no id is chosen at all: picking either would be picking blind");
});

test("a referenced row is skipped, and the verdict says what points at it and what a delete would do", () => {
  const d = decide({ wanted: "Makro", rows, refs: stock });
  assert.equal(d.go, false);
  assert.match(d.verdict, /4 row\(s\) in stock_receipts/);
  assert.match(d.verdict, /SET NULL/);
  assert.equal(d.referencedBy.length, 1);
});

test("--i-know-it-is-referenced lets it through, still naming the damage", () => {
  const d = decide({ wanted: "Makro", rows, refs: stock, force: true });
  assert.equal(d.go, true);
  assert.match(d.verdict, /^DELETE ANYWAY/);
  assert.match(d.verdict, /stock_receipts/);
});

test("force does NOT invent a row that is not there, nor resolve a shared name", () => {
  assert.equal(decide({ wanted: "Nothing Like This", rows, refs: nothing, force: true }).go, false);
  assert.equal(decide({ wanted: "Twin", rows, refs: nothing, force: true }).go, false);
});

test("planFor keeps the order asked and decides each name independently", () => {
  const p = planFor({ names: ["Makro", "PetMart", "Twin"], rows, refs: stock });
  assert.deepEqual(
    p.map((x) => x.go),
    [false, true, false],
  );
  assert.deepEqual(
    p.map((x) => x.name),
    ["Makro", "PetMart", "Twin"],
  );
});

test("every foreign key to suppliers is covered, and each says what a delete does to it", () => {
  assert.deepEqual(
    REFERENCES.map((r) => r.table),
    [
      "supplier_locations",
      "shelter_friends",
      "stock_receipts",
      "stock_deliveries",
      "merch_products",
      "merch_supplier_emails",
      "merch_order_parts",
    ],
    "seven foreign keys reference suppliers as of 2026-12-11; a new one must be added here or a delete will fire it unseen",
  );
  for (const r of REFERENCES) assert.ok(r.onDelete.length > 10, `${r.table} must say what a delete does to it`);
});
