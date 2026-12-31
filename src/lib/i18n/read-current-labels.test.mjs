import test from "node:test";
import assert from "node:assert/strict";
import { readCurrentLabels } from "./labels.ts";

test("a failed read is reported, never turned into empty labels (CR-46)", async () => {
  const r = await readCurrentLabels(Promise.resolve({ data: null, error: { message: "timeout" } }));
  assert.equal(r.error.message, "timeout");
});
test("stored labels come back as they are", async () => {
  const labels = { name: { th: "ก", de: "x" } };
  assert.deepEqual(await readCurrentLabels(Promise.resolve({ data: { labels }, error: null })), { labels, error: null });
});
test("a missing row reads as null labels with no error", async () => {
  assert.deepEqual(await readCurrentLabels(Promise.resolve({ data: null, error: null })), { labels: null, error: null });
});
