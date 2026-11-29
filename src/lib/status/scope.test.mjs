import test from "node:test";
import assert from "node:assert/strict";
import { CHECK_SCOPE, forPlatform, forShelter, parseShelterRowKey, shelterRowKey } from "./scope.ts";

// The twelve checks runHealthChecks() runs (health.ts). A check added there without a scope fails typecheck; this
// pins the sort itself, so changing who a check is for is a visible decision, not a drive-by.
const EXPECTED = {
  database: "platform", drive: "shelter", migrations: "platform", release: "platform", releaseMail: "platform",
  backup: "platform", origin: "platform", cronJobs: "platform", ups: "platform", driveMirror: "both",
  spareClone: "platform", credentials: "platform",
};

test("every check is declared, with a reason", () => {
  assert.deepEqual(Object.fromEntries(Object.entries(CHECK_SCOPE).map(([k, v]) => [k, v.scope])), EXPECTED);
  for (const [k, v] of Object.entries(CHECK_SCOPE)) assert.ok(v.why.length > 20, `${k} has no reason`);
});

test("a both check is on both pages; the others on one", () => {
  assert.ok(forShelter("driveMirror") && forPlatform("driveMirror"));
  assert.ok(forShelter("drive") && !forPlatform("drive"));
  assert.ok(!forShelter("ups") && forPlatform("ups"));
});

test("a shelter row key round-trips, and a plain key is not one", () => {
  assert.equal(shelterRowKey("driveMirror", "first-shelter"), "driveMirror:first-shelter");
  assert.deepEqual(parseShelterRowKey("driveMirror:first-shelter"), { key: "driveMirror", shelterKey: "first-shelter" });
  assert.equal(parseShelterRowKey("driveMirror"), null);
  assert.equal(parseShelterRowKey("nonsense:first-shelter"), null);
});
