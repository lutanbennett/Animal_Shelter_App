import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { UPLOADS_PATH } from "../src/lib/google/drive-folders.ts";
import { stagedSweepLine, summariseStage } from "../worker/writer-runs.mjs";
import { classifyStaged, findStagedFolder } from "./lib/staged-orphans.mjs";

const now = Date.parse("2026-12-05T00:00:00Z");
const day = (n) => new Date(now - n * 86_400_000).toISOString();

test("old unreferenced file is an orphan", () => {
  const r = classifyStaged([{ id: "a", createdTime: day(40) }], [], now);
  assert.equal(r.orphans.length, 1);
  assert.equal(r.orphans[0].ageDays, 40);
});
test("a file a row points at is never listed, however old", () => {
  const r = classifyStaged([{ id: "a", createdTime: day(400) }], ["a"], now);
  assert.equal(r.orphans.length, 0);
  assert.equal(r.referenced, 1);
});
test("a young file is kept", () => {
  const r = classifyStaged([{ id: "a", createdTime: day(3) }], [], now);
  assert.equal(r.orphans.length, 0);
  assert.equal(r.young, 1);
});
test("no readable date means keep", () => {
  assert.equal(classifyStaged([{ id: "a" }, { id: "b", createdTime: "junk" }], [], now).orphans.length, 0);
});

// #stgor t3: the sweep and the upload must name one folder. A fake Drive holding what the upload creates.
test("the sweep reads the folder the upload writes", async () => {
  const folders = [];
  let id = "root";
  for (const name of UPLOADS_PATH) { folders.push({ id: `${id}/${name}`, parent: id, name }); id = `${id}/${name}`; }
  const list = async (q) => {
    const [, parent, name] = /^'(.*)' in parents and name = '(.*?)' and/.exec(q);
    return folders.filter((f) => f.parent === parent && f.name === name);
  };
  assert.equal(await findStagedFolder(list, "root"), id);
  assert.equal(await findStagedFolder(list, "elsewhere"), null);
});
test("both writers, the sweep and the report take the path from one place", () => {
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
  for (const f of ["src/lib/google/drive.ts", "src/app/upload-centre-actions.ts"]) assert.match(read(f), /findOrCreateFolderPath\(drive, rootId, UPLOADS_PATH\)/, f);
  for (const f of ["src/lib/uploads/staged-sweep.ts", "scripts/report-staged-orphans.mjs"]) {
    assert.match(read(f), /findStagedFolder\(/, f);
    assert.doesNotMatch(read(f), /name = 'Uploads'/, f);
  }
});
test("a missing folder reads as a failure in words on the status tile", () => {
  assert.deepEqual(summariseStage(stagedSweepLine(424, JSON.stringify({ fault: "no folder" }))), { outcome: "failed", note: "failed, no folder" });
  assert.equal(summariseStage(stagedSweepLine(200, "{}")).outcome, "ok");
});
