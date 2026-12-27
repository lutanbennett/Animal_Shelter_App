import test from "node:test";
import assert from "node:assert/strict";
import { askPiLost, isServerAction, refusedSave } from "./pi-status.ts";

test("only a Server Action counts as a save", () => {
  assert.equal(isServerAction({ method: "POST", headers: { "next-action": "abc" } }), true);
  assert.equal(isServerAction({ method: "POST", headers: {} }), false);
  assert.equal(isServerAction(undefined), false);
});

test("the Worker's two refusals are told apart", () => {
  const by = (v) => new Response("", { headers: { "x-lanna-served-by": v } });
  assert.equal(refusedSave(by("pi-unavailable")), "unsent");
  assert.equal(refusedSave(by("pi-timeout")), "unknown");
  assert.equal(refusedSave(by("pi")), null);
});

test("only an answer of up:false means lost", async () => {
  assert.equal(await askPiLost(async () => new Response('{"up":false}')), true);
  assert.equal(await askPiLost(async () => new Response('{"up":true}')), false);
  assert.equal(await askPiLost(async () => new Response("", { status: 404 })), false);
  assert.equal(await askPiLost(async () => { throw new TypeError("offline"); }), false);
});
