import test from "node:test";
import assert from "node:assert/strict";
import { readPairs, plan } from "./lib/supplier-load.mjs";

const csv = "location,bills,supplier name,supplier location\nAcme rama9,3,Acme Mart,Rama 9\nacme  r9,2,acme mart,rama 9\nAcme cm,1,Acme Mart,Chiang Mai\nCorner,4,Corner Shop,\nskip,1,,\n";
const none = { suppliers: [], locations: [] };

test("pairs fold case and drop unfilled rows", () => {
  assert.equal(readPairs(csv).length, 3);
});
test("plan creates each supplier and branch once", () => {
  const p = plan(readPairs(csv), none);
  assert.deepEqual(p.suppliers, ["Acme Mart", "Corner Shop"]);
  assert.equal(p.locations.length, 2);
  assert.deepEqual(p.accounts, ["Acme Mart, Rama 9", "Acme Mart, Chiang Mai", "Corner Shop"]);
});
test("a second run has nothing to create", () => {
  const ex = { suppliers: [{ id: "a", name: "Acme Mart" }, { id: "b", name: "Corner Shop" }], locations: [{ supplier_id: "a", name: "Rama 9" }, { supplier_id: "a", name: "Chiang Mai" }] };
  const p = plan(readPairs(csv), ex);
  assert.equal(p.suppliers.length + p.locations.length, 0);
});
test("bill_accounts are never planned, so kind_id stays null", () => {
  const p = plan(readPairs(csv), none);
  assert.deepEqual(Object.keys(p).sort(), ["accounts", "already", "locations", "suppliers", "updates"]);
  assert.ok(p.accounts.every((a) => typeof a === "string"));
});

const withCodes = "location,bills,supplier name,supplier location,branch code,suburb\nA north,3,Acme Mart,North,00005,Hang Dong\nA north again,2,Acme Mart,Northern,00005,\nA south,1,Acme Mart,South,00002,Hang Dong\n";
test("a branch code is the branch: one code is one location however it is spelt, two codes under one name are two", () => {
  const pairs = readPairs(withCodes);
  assert.equal(pairs.length, 2);
  const p = plan(pairs, none);
  assert.equal(p.locations.length, 2);
  assert.deepEqual(p.accounts, ["Acme Mart — Hang Dong, North (00005)", "Acme Mart — Hang Dong, South (00002)"]);
});
test("a branch already there without its code or suburb is filled, never overwritten", () => {
  const ex = { suppliers: [{ id: "a", name: "Acme Mart" }], locations: [{ supplier_id: "a", name: "North", branch_code: null, suburb: null }, { supplier_id: "a", name: "South", branch_code: "00099", suburb: "Elsewhere" }] };
  const p = plan(readPairs(withCodes), ex);
  assert.deepEqual(p.updates, [{ supplier: "Acme Mart", name: "North", branch_code: "00005", suburb: "Hang Dong" }]);
  assert.equal(p.locations.length, 1); // 00002 is not the existing South (00099): a different code is a different branch
});

test("a branch written with and without its code is one branch in either order, and a re-run plans nothing", () => {
  const coded = { name: "Shop", location: "North", code: "001", suburb: "Town" };
  const bare = { name: "Shop", location: "North" };
  for (const pairs of [[coded, bare], [bare, coded]]) {
    const first = plan(pairs, { suppliers: [], locations: [] });
    assert.equal(first.locations.length, 1);
    assert.equal(first.locations[0].code, "001");
    const again = plan(pairs, { suppliers: [{ id: "s", name: "Shop" }], locations: [{ supplier_id: "s", name: "North", branch_code: "001", suburb: "Town" }] });
    assert.deepEqual([again.locations, again.updates], [[], []]);
  }
});
