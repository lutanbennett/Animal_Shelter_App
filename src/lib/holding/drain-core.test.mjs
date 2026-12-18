import test from "node:test";
import assert from "node:assert/strict";
import { drainOne } from "./drain-core.ts";

const row = (over = {}) => ({ id: "r1", inbox: "bills", filed_at: null, held_copy_deleted_at: null, platform_file_id: "p1", ...over });
function fake(over = {}) {
  const log = [];
  const deps = {
    download: async () => { log.push("download"); return new Blob(["x"]); },
    fileIntoInbox: async () => { log.push("file"); },
    markFiled: async () => { log.push("markFiled"); },
    deleteHeldCopy: async () => { log.push("delete"); },
    markCopyDeleted: async () => { log.push("markDeleted"); },
    recordError: async (_r, m) => { log.push(`error:${m}`); },
    ...over,
  };
  return { log, deps };
}

test("files first, marks it filed, and only then deletes the held copy", async () => {
  const { log, deps } = fake();
  assert.equal(await drainOne(row(), deps), "filed");
  assert.deepEqual(log, ["download", "file", "markFiled", "delete", "markDeleted"]);
});

test("a failed filing keeps the held copy", async () => {
  const { log, deps } = fake({ fileIntoInbox: async () => { throw new Error("drive down"); } });
  assert.equal(await drainOne(row(), deps), "failed");
  assert.deepEqual(log, ["download", "error:drive down"]);
});

test("filed but copy not deleted: the next run only deletes, files nothing again", async () => {
  const { log, deps } = fake();
  assert.equal(await drainOne(row({ filed_at: "2026-12-18T00:00:00Z" }), deps), "cleaned");
  assert.deepEqual(log, ["delete", "markDeleted"]);
});

test("a finished row is left alone", async () => {
  const { log, deps } = fake();
  assert.equal(await drainOne(row({ filed_at: "x", held_copy_deleted_at: "y" }), deps), "left");
  assert.deepEqual(log, []);
});

test("a failed delete leaves the row filed, so a retry cleans without refiling", async () => {
  const { log, deps } = fake({ deleteHeldCopy: async () => { throw new Error("nope"); } });
  assert.equal(await drainOne(row(), deps), "failed");
  assert.deepEqual(log, ["download", "file", "markFiled", "error:nope"]);
});

test("a record page drains like any other: filed, marked, then the held copy goes", async () => {
  const { log, deps } = fake();
  assert.equal(await drainOne(row({ inbox: "record" }), deps), "filed");
  assert.deepEqual(log, ["download", "file", "markFiled", "delete", "markDeleted"]);
});
