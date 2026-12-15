import { test } from "node:test";
import assert from "node:assert/strict";
import { NO_KIND, matchesKind, matchesSearch, relatedKinds } from "./filter.ts";

const supplier = {
  name: "Pet Mart", phone: "081-000-0000", email: null, line_id: "petmart", messenger_id: null, whatsapp: null,
  address: "Chiang Mai", notes: "อาหารสัตว์", kind_ids: [],
  branches: [{ name: "Branch 2", branch_code: "00048", suburb: "San Sai", address: "Mae Jo Road" }],
};

test("search reaches the supplier and every branch, all words", () => {
  for (const q of ["pet", "PETMART", "081-000", "อาหาร", "san sai", "00048", "mae jo", "pet san", "  "]) assert.ok(matchesSearch(supplier, q), q);
  assert.ok(!matchesSearch(supplier, "pet makro"));
  assert.ok(!matchesSearch(supplier, "a,b)%"));
});

const options = [
  { id: "util", label: "Utilities", depth: 0 },
  { id: "power", label: "Electricity", depth: 1 },
  { id: "water", label: "Water", depth: 1 },
  { id: "food", label: "Food", depth: 0 },
];

test("a supplier with no kinds matches no chosen kind, only No kind set", () => {
  for (const o of options) assert.ok(!matchesKind({ kind_ids: [] }, relatedKinds(options, o.id)));
  assert.ok(matchesKind({ kind_ids: [] }, NO_KIND));
  assert.ok(!matchesKind({ kind_ids: ["water"] }, NO_KIND));
});

test("a parent covers its children and a child counts for its parent", () => {
  assert.ok(matchesKind({ kind_ids: ["util"] }, relatedKinds(options, "water")));
  assert.ok(matchesKind({ kind_ids: ["water"] }, relatedKinds(options, "util")));
  assert.ok(!matchesKind({ kind_ids: ["power"] }, relatedKinds(options, "water")));
  assert.ok(!matchesKind({ kind_ids: ["food"] }, relatedKinds(options, "util")));
  assert.ok(matchesKind({ kind_ids: ["food"] }, null));
});

test("three levels: every group above and everything below", () => {
  const deep = [{ id: "ops", label: "Ops", depth: 0 }, { id: "med", label: "Medical", depth: 1 }, { id: "drugs", label: "Drugs", depth: 2 }, { id: "food", label: "Food", depth: 1 }, { id: "x", label: "X", depth: 0 }];
  assert.deepEqual([...relatedKinds(deep, "drugs")].sort(), ["drugs", "med", "ops"]);
  assert.deepEqual([...relatedKinds(deep, "med")].sort(), ["drugs", "med", "ops"]);
  assert.deepEqual([...relatedKinds(deep, "food")].sort(), ["food", "ops"]);
});
