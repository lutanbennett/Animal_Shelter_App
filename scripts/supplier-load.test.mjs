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
  assert.deepEqual(Object.keys(p).sort(), ["accounts", "already", "locations", "suppliers"]);
  assert.ok(p.accounts.every((a) => typeof a === "string"));
});
