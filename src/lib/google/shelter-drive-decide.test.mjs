import test from "node:test";
import assert from "node:assert/strict";
import { decideCredentials, neverConnected, DriveNeverConnectedError } from "./shelter-drive-decide.ts";

// #upbtn: which shelters are known, without asking Google, to have no photo storage.
test("no row and no environment Google settings is never connected", () => {
  assert.equal(neverConnected(null, false), true);
  assert.equal(neverConnected(null, null), true);
});
test("a staged consent is not yet a connection", () => {
  assert.equal(neverConnected({ staged: true }, false), true);
});
test("a live row, or the environment's settings, is a connection (broken or not is Google's to say)", () => {
  assert.equal(neverConnected({ staged: false }, false), false);
  assert.equal(neverConnected(null, true), false);
  assert.equal(neverConnected({ staged: true }, true), false);
});

// #drvwd: the screen says Connect for this refusal and Reconnect for every other one.
test("a shelter with no connection refuses with the never-connected class", async () => {
  await assert.rejects(decideCredentials(null, false), DriveNeverConnectedError);
});
