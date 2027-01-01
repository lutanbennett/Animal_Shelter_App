import { test } from "node:test";
import assert from "node:assert/strict";
import { meterSubrequests, METER_KEY, sweepGoesFirst, SUBREQUEST_LIMIT, SUBREQUEST_RESERVE } from "./subrequests.mjs";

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

test("publishes the meter for the run and withdraws it on stop", async () => {
  const before = globalThis.fetch;
  globalThis.fetch = async () => new Response("ok");
  const meter = meterSubrequests();
  assert.equal(globalThis[METER_KEY], meter);
  await fetch("https://a.invalid/");
  assert.equal(globalThis[METER_KEY].left, SUBREQUEST_LIMIT - SUBREQUEST_RESERVE - 1);
  meter.stop();
  assert.equal(globalThis[METER_KEY], undefined);
  globalThis.fetch = before;
});

test("the sweep and the writers alternate on consecutive ticks, whatever the interval", () => {
  const quarter = 15 * 60_000;
  const t0 = Date.UTC(2026, 10, 30, 3, 45);
  const run = [0, 1, 2, 3].map((i) => sweepGoesFirst(t0 + i * quarter, "*/15 * * * *"));
  assert.deepEqual(run, [run[0], !run[0], run[0], !run[0]]);
  const half = [0, 1, 2].map((i) => sweepGoesFirst(t0 + i * 2 * quarter, "*/30 * * * *"));
  assert.deepEqual(half, [half[0], !half[0], half[0]]);
  // A shape it cannot read falls back to fifteen minutes.
  assert.notEqual(sweepGoesFirst(t0, "0 * * * *"), sweepGoesFirst(t0 + quarter, "0 * * * *"));
});

test("inside a run a call past the ceiling is refused; outside it, exempt and after stop it is not (#stkjb)", async () => {
  const before = globalThis.fetch;
  globalThis.fetch = async () => new Response("ok");
  const meter = meterSubrequests();
  const wrapped = globalThis.fetch;
  await meter.run(async () => {
    for (let i = 0; i < SUBREQUEST_LIMIT - SUBREQUEST_RESERVE; i++) await fetch("https://a.invalid/");
    await assert.rejects(() => fetch("https://a.invalid/"), /subrequest budget spent/);
    await meter.exempt(() => fetch("https://a.invalid/"));
  });
  await fetch("https://a.invalid/"); // a web request in the same isolate
  meter.stop();
  await wrapped("https://a.invalid/"); // a reference a library kept
  globalThis.fetch = before;
});
