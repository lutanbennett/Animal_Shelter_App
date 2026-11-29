import { test } from "node:test";
import assert from "node:assert/strict";
import { meterSubrequests, SUBREQUEST_LIMIT, SUBREQUEST_RESERVE } from "./subrequests.mjs";

test("counts each global fetch per stage and restores fetch on stop", async () => {
  const before = globalThis.fetch;
  globalThis.fetch = async () => new Response("ok");
  const stub = globalThis.fetch;
  const meter = meterSubrequests();
  await fetch("https://a.invalid/");
  meter.stage("one");
  await fetch("https://a.invalid/");
  await fetch("https://a.invalid/");
  meter.stage("two");
  assert.equal(meter.used, 3);
  assert.equal(meter.left, SUBREQUEST_LIMIT - SUBREQUEST_RESERVE - 3);
  assert.equal(meter.summary(), `subrequests: one 1, two 2 = 3 of ${SUBREQUEST_LIMIT} (a floor)`);
  meter.stop();
  assert.equal(globalThis.fetch, stub);
  globalThis.fetch = before;
});

test("left reaches zero when only the reserve remains", async () => {
  const before = globalThis.fetch;
  globalThis.fetch = async () => new Response("ok");
  const meter = meterSubrequests();
  for (let i = 0; i < SUBREQUEST_LIMIT - SUBREQUEST_RESERVE; i++) await fetch("https://a.invalid/");
  assert.equal(meter.left, 0);
  meter.stop();
  globalThis.fetch = before;
});
