import test from "node:test";
import assert from "node:assert/strict";
import { accountFits, kindsBySupplier, splitByKind, setUpFor } from "./account-kinds.ts";

const account = (id, kindId = null, supplierKindIds) => ({ id, kindId, supplierKindIds });
const kinds = ["food", "cleaning", "vet", "utilities", "water"];
const parent = (k) => (k === "water" ? "utilities" : null);

test("a supplier with no kinds declared is listed for every kind of bill", () => {
  for (const declared of [undefined, []]) {
    for (const k of kinds) assert.equal(accountFits(account("a", null, declared), k, parent(k)), true, k);
  }
  assert.equal(accountFits(account("a", null, []), "", null), true);
});

test("an account with no declaration still follows its own key, as before", () => {
  assert.equal(accountFits(account("a", "food"), "food", null), true);
  assert.equal(accountFits(account("a", "food"), "vet", null), false);
  assert.equal(accountFits(account("a", "food"), "", null), false);
});

test("declared kinds narrow a blank account and widen a keyed one", () => {
  const makro = account("m", "food", ["food", "cleaning"]);
  assert.equal(accountFits(makro, "cleaning", null), true);
  assert.equal(accountFits(makro, "vet", null), false);
  assert.equal(accountFits(account("b", null, ["food"]), "vet", null), false);
  assert.equal(accountFits(account("b", null, ["food"]), "", null), true);
  assert.equal(accountFits(account("w", null, ["utilities"]), "water", "utilities"), true);
});

test("nothing is dropped, and the chosen account stays first", () => {
  const list = [account("a", null, ["food"]), account("b", null, []), account("c", null, ["vet"])];
  const { fitting, others } = splitByKind(list, "food", null, "c");
  assert.deepEqual(fitting.map((a) => a.id), ["a", "b", "c"]);
  assert.deepEqual(others, []);
  assert.deepEqual(splitByKind(list, "food", null).others.map((a) => a.id), ["c"]);
});

test("the other heading names what an account was set up for", () => {
  const names = new Map([["food", "Food"], ["vet", "Vet"]]);
  assert.equal(setUpFor(account("a", null, ["food", "vet"]), names), "Food, Vet");
  assert.equal(setUpFor(account("a", "vet", ["food"]), names), "Vet");
  assert.deepEqual(kindsBySupplier([{ supplier_id: "s", kind_id: "food" }, { supplier_id: "s", kind_id: "vet" }]).get("s"), ["food", "vet"]);
});
