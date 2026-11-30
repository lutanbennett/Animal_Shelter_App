import test from "node:test";
import assert from "node:assert/strict";
import { CHECK_SCOPE, audienceId, forPlatform, forShelter, openRowsFor, parseShelterRowKey, runMailFor, shelterRowKey } from "./scope.ts";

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

// #sccs7: which open alert rows, and which share of a run's mail, a viewer is shown.
const MINE = { kind: "shelter", shelterId: "id-a", shelterKey: "a" };
const ROWS = ["database", "ups", "driveMirror", "drive", "driveMirror:a", "driveMirror:b", "retiredCheck"];

test("the product administrators see every open row", () => {
  assert.deepEqual(openRowsFor(ROWS, { kind: "platform" }), ROWS);
});

test("a shelter sees its own rows, never a platform row or another shelter's half", () => {
  // drive carries no shelter and retiredCheck is declared by nothing: both cannot be placed, so both are shown (widen).
  assert.deepEqual(openRowsFor(ROWS, MINE), ["drive", "driveMirror:a", "retiredCheck"]);
});

test("a shelter page that does not know its shelter widens to every shelter's half", () => {
  assert.deepEqual(openRowsFor(ROWS, { kind: "shelter", shelterId: null, shelterKey: null }), ["drive", "driveMirror:a", "driveMirror:b", "retiredCheck"]);
});

const run = (mailed) => ({ sent: ["p@x", "a@x", "b@x"], skipped: [{ address: "q@x", reason: "unverified" }], note: "whole", mailed });
const shares = { audiences: [
  { audience: "platform", sent: ["p@x"], skipped: [{ address: "q@x", reason: "unverified" }], note: "platform note" },
  { audience: audienceId(MINE), sent: ["a@x"], skipped: [], note: null },
] };

test("a shelter reads only its own share of a run", () => {
  assert.deepEqual(runMailFor(run(shares), MINE), { sent: ["a@x"], skipped: [], note: null });
  assert.equal(runMailFor(run(shares), { kind: "shelter", shelterId: "id-c", shelterKey: "c" }), null);
});

test("the product administrators read the run whole", () => {
  assert.deepEqual(runMailFor(run(shares), { kind: "platform" }), { sent: ["p@x", "a@x", "b@x"], skipped: [{ address: "q@x", reason: "unverified" }], note: "whole" });
});

test("a run recorded before the shares, or a page with no shelter, is read whole (widen)", () => {
  assert.equal(runMailFor(run({ failed: ["ups"], recovered: [] }), MINE).note, "whole");
  assert.equal(runMailFor(run(null), MINE).note, "whole");
  assert.equal(runMailFor(run(shares), { kind: "shelter", shelterId: null, shelterKey: "a" }).note, "whole");
});

test("the share id matches the alert run's grouping", () => {
  assert.equal(audienceId({ kind: "platform" }), "platform");
  assert.equal(audienceId(MINE), "shelter:id-a");
  assert.equal(audienceId({ kind: "shelter", shelterId: null, shelterKey: null }), "shelter:unknown");
});
