import { test } from "node:test";
import assert from "node:assert/strict";
import { OTHER, groupByType, matchesName } from "./picker-groups.ts";

const types = [{ id: "food", label: "Food" }, { id: "med", label: "Medicine" }];
const s = (id) => ({ id, name: id });

test("several types show under each, none goes under Other, empty groups are dropped", () => {
  const got = groupByType([s("a"), s("b")], types, { a: ["food", "med"] }, "Other");
  assert.deepEqual(got.map((g) => [g.id, g.suppliers.map((x) => x.id)]), [["food", ["a"]], ["med", ["a"]], [OTHER, ["b"]]]);
});

test("a type the login cannot read is treated as none", () => {
  assert.deepEqual(groupByType([s("a")], [], { a: ["food"] }, "Other").map((g) => g.id), [OTHER]);
});

test("search needs every word", () => {
  assert.equal(matchesName("Chiang Mai Pet Supplies", "pet chiang"), true);
  assert.equal(matchesName("Chiang Mai Pet Supplies", "pet vet"), false);
});
