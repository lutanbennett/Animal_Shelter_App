import test from "node:test";
import assert from "node:assert/strict";
import { bounceReason, fileOrHold, holdFile, refusalFromMessage } from "./hold-file.ts";

const NOW = new Date("2026-12-18T00:00:00Z");
const item = { messageKey: "<m>#1", name: "a.pdf", mimeType: "application/pdf", content: new Blob(["x"]), size: 10 };
function fake(over = {}) {
  const calls = { uploaded: 0, inserted: 0, removed: [] };
  const deps = {
    alreadyHeld: async () => false,
    state: async () => ({ disconnectedSince: "2026-12-17T00:00:00Z", capBytes: 100, waitingBytes: 0 }),
    upload: async () => { calls.uploaded += 1; return "p1"; },
    insert: async () => { calls.inserted += 1; return "held"; },
    remove: async (id) => { calls.removed.push(id); },
    ...over,
  };
  return { calls, deps };
}
// What the routes pass: true only for a connection that exists and does not work.
const holdable = (err) => err.message === "disconnected";
const failing = (message) => async () => { throw new Error(message); };

test("connected: filed, nothing held", async () => {
  const { calls, deps } = fake();
  assert.equal(await fileOrHold(async () => {}, holdable, () => holdFile(item, deps, NOW)), "filed");
  assert.equal(calls.uploaded, 0);
});

test("never connected: the error stands, so the email bounces as before", async () => {
  const { calls, deps } = fake();
  await assert.rejects(fileOrHold(failing("never connected"), holdable, () => holdFile(item, deps, NOW)), /never connected/);
  assert.equal(calls.uploaded, 0);
});

test("disconnected: held", async () => {
  const { calls, deps } = fake();
  assert.equal(await fileOrHold(failing("disconnected"), holdable, () => holdFile(item, deps, NOW)), "held");
  assert.deepEqual(calls, { uploaded: 1, inserted: 1, removed: [] });
});

test("past 7 days: refused before uploading", async () => {
  const { calls, deps } = fake({ state: async () => ({ disconnectedSince: "2026-12-11T00:00:00Z", capBytes: 100, waitingBytes: 0 }) });
  assert.equal(await holdFile(item, deps, NOW), "expired");
  assert.equal(calls.uploaded, 0);
});

test("over the cap: refused before uploading", async () => {
  const { calls, deps } = fake({ state: async () => ({ disconnectedSince: "2026-12-17T00:00:00Z", capBytes: 100, waitingBytes: 91 }) });
  assert.equal(await holdFile(item, deps, NOW), "full");
  assert.equal(calls.uploaded, 0);
});

test("the database's refusal or a failed row removes the uploaded copy", async () => {
  const full = fake({ insert: async () => "full" });
  assert.equal(await holdFile(item, full.deps, NOW), "full");
  assert.deepEqual(full.calls.removed, ["p1"]);
  const broken = fake({ insert: failing("db down") });
  await assert.rejects(holdFile(item, broken.deps, NOW), /db down/);
  assert.deepEqual(broken.calls.removed, ["p1"]);
});

test("already held: success, not uploaded twice", async () => {
  const { calls, deps } = fake({ alreadyHeld: async () => true });
  assert.equal(await holdFile(item, deps, NOW), "already");
  assert.equal(calls.uploaded, 0);
});

test("refusals are read from the trigger and worded plainly", () => {
  assert.equal(refusalFromMessage("held_files.full"), "full");
  assert.equal(refusalFromMessage("held_files.expired"), "expired");
  assert.equal(refusalFromMessage("held_files.not_disconnected"), null);
  assert.match(bounceReason("full", "invoice", 0), /holding area is full/);
  assert.match(bounceReason("expired", "document", 2), /more than 7 days.*2 other attachments were kept/);
});

test("an upload in the app has no message key: held without asking whether it arrived before", async () => {
  const { calls, deps } = fake({ alreadyHeld: failing("asked") });
  assert.equal(await holdFile({ ...item, messageKey: null }, deps, NOW), "held");
  assert.equal(calls.inserted, 1);
});
