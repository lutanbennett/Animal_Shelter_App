import test from "node:test";
import assert from "node:assert/strict";
import { probeConnection, UNKNOWN_TTL_MS, PROBE_TTL_MS } from "./photo-storage-probe.ts";

test("a slow Drive answer is unknown with a short memory", async () => {
  const a = await probeConnection(() => new Promise(() => {}), 20);
  assert.deepEqual(a, { usable: true, unknown: true, ttlMs: UNKNOWN_TTL_MS });
  assert.ok(UNKNOWN_TTL_MS < PROBE_TTL_MS);
});
test("a quick answer is remembered for a minute", async () => {
  assert.deepEqual(await probeConnection(async () => true, 50), { usable: true, unknown: false, ttlMs: PROBE_TTL_MS });
  assert.deepEqual(await probeConnection(async () => false, 50), { usable: false, unknown: false, ttlMs: PROBE_TTL_MS });
});
test("a failed check is unknown too", async () => {
  assert.equal((await probeConnection(async () => { throw new Error("x"); }, 50)).unknown, true);
});
