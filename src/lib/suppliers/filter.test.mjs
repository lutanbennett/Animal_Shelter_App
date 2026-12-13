import { test } from "node:test";
import assert from "node:assert/strict";
import { matchesKind, matchesSearch, relatedKinds } from "./filter.ts";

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
  { id: "util", label: "Utilities", child: false },
  { id: "power", label: "Electricity", child: true },
  { id: "water", label: "Water", child: true },
  { id: "food", label: "Food", child: false },
];

test("nothing declared matches every kind", () => {
  for (const o of options) assert.ok(matchesKind({ kind_ids: [] }, relatedKinds(options, o.id)));
});

test("a parent covers its children and a child counts for its parent", () => {
  assert.ok(matchesKind({ kind_ids: ["util"] }, relatedKinds(options, "water")));
  assert.ok(matchesKind({ kind_ids: ["water"] }, relatedKinds(options, "util")));
  assert.ok(!matchesKind({ kind_ids: ["power"] }, relatedKinds(options, "water")));
  assert.ok(!matchesKind({ kind_ids: ["food"] }, relatedKinds(options, "util")));
  assert.ok(matchesKind({ kind_ids: ["food"] }, null));
});
