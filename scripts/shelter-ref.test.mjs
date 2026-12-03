import test from "node:test";
import assert from "node:assert/strict";
import { describeShelter, numberedWriteRefusal, resolveShelterRef, settleShelterRef, shelterRefKind, shelterRefWhere } from "./lib/shelter-ref.mjs";

const S = { id: "49f04328-a665-490f-8e44-80c0103f5874", key: "trial-2", name: "Drive proof 2", shelter_number: 19 };

test("kinds", () => {
  assert.equal(shelterRefKind("19"), "number");
  assert.equal(shelterRefKind("trial-2"), "key");
  assert.equal(shelterRefKind(S.id), "uuid");
});
test("where fragments", () => {
  assert.equal(shelterRefWhere("19").sql, "shelter_number = 19");
  assert.equal(shelterRefWhere("o'x").sql, "key = 'o''x'");
  assert.throws(() => shelterRefWhere("12345678901"));
});
test("resolve: exactly one row or an error", async () => {
  assert.equal((await resolveShelterRef(async () => [S], "19")).shelter.key, "trial-2");
  assert.match((await resolveShelterRef(async () => [], "20")).error, /No shelter with number "20"/);
  assert.match((await resolveShelterRef(async () => [], undefined)).error, /Name one shelter/);
});
test("a write through a number needs the key retyped; a read or a key does not", () => {
  assert.match(numberedWriteRefusal({ via: "number", apply: true, shelter: S, confirm: null }), /--confirm-shelter trial-2/);
  assert.match(numberedWriteRefusal({ via: "number", apply: true, shelter: S, confirm: "trial-3" }), /CONFIRM/);
  assert.equal(numberedWriteRefusal({ via: "number", apply: true, shelter: S, confirm: "trial-2" }), null);
  assert.equal(numberedWriteRefusal({ via: "number", apply: false, shelter: S }), null);
  assert.equal(numberedWriteRefusal({ via: "key", apply: true, shelter: S }), null);
});
test("settle prints number, key and name", async () => {
  const lines = [];
  const r = await settleShelterRef({ q: async () => [S], ref: "19", apply: false, log: (l) => lines.push(l) });
  assert.ok(r.shelter);
  assert.ok(lines[0].includes(describeShelter(S)) && lines[0].includes("19") && lines[0].includes("trial-2") && lines[0].includes("Drive proof 2"));
});
