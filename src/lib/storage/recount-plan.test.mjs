import { test } from "node:test";
import assert from "node:assert/strict";
import { filesUnder, planLedger } from "./recount-plan.mjs";

const F = "application/vnd.google-apps.folder";
const items = [
  { id: "root", mimeType: F, parents: ["mydrive"] },
  { id: "sub", mimeType: F, parents: ["root"] },
  { id: "a", size: "10", parents: ["root"] },
  { id: "b", size: "20", parents: ["sub"] },
  { id: "doc", mimeType: "application/vnd.google-apps.document", parents: ["sub"] },
  { id: "other", size: "99", parents: ["elsewhere"] },
];

test("counts every sized file under the folder, at any depth, and nothing outside it", () => {
  assert.deepEqual(filesUnder(items, "root").map((f) => [f.id, f.size]).sort(), [["a", 10], ["b", 20]]);
});

test("a folder that is not in the listing is not an empty folder", () => {
  assert.equal(filesUnder(items, "nowhere"), null);
  assert.deepEqual(filesUnder([{ id: "empty", mimeType: F }], "empty"), []);
});

test("adds bulk-loaded files, corrects sizes and removes hand-deleted ones", () => {
  const rows = [
    { drive_file_id: "a", size_bytes: 11, added_at: "2026-01-01T00:00:00Z" },
    { drive_file_id: "gone", size_bytes: 5, added_at: "2026-01-01T00:00:00Z" },
    { drive_file_id: "just-uploaded", size_bytes: 5, added_at: "2026-12-28T00:00:01Z" },
  ];
  const plan = planLedger(filesUnder(items, "root"), rows, Date.parse("2026-12-28T00:00:00Z"));
  assert.deepEqual(plan.add.map((f) => f.id), ["b"]);
  assert.deepEqual(plan.resize.map((f) => f.id), ["a"]);
  assert.deepEqual(plan.remove, ["gone"]);
});
