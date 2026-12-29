import assert from "node:assert/strict";
import { test } from "node:test";
import { queueFileAccess } from "./access-batch.ts";

const fake = (answers, calls) => ({
  rpc: async (name, args) => {
    calls.push({ name, args });
    if (name !== "drive_file_access_many") return { data: answers[args.p_drive_file_id] ?? "none", error: null };
    return { data: args.p_drive_file_ids.map((id) => ({ file_id: id, access: answers[id] ?? "none" })), error: null };
  },
});

test("pictures asked together are one question, and each gets its own answer", async () => {
  const calls = [];
  const db = fake({ a: "public", b: "internal" }, calls);
  const got = await Promise.all(["a", "b", "c", "a"].map((id) => queueFileAccess("me", db, id, 1)));
  assert.deepEqual(got.map((g) => g.access), ["public", "internal", "none", "public"]);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].args.p_drive_file_ids, ["a", "b", "c"]);
});

test("two logins never share a question, and nothing is remembered afterwards", async () => {
  const mine = [];
  const theirs = [];
  const [m, t] = await Promise.all([
    queueFileAccess("me", fake({ a: "internal" }, mine), "a", 1),
    queueFileAccess("them", fake({}, theirs), "a", 1),
  ]);
  assert.deepEqual([m.access, t.access], ["internal", "none"]);
  assert.equal((await queueFileAccess("me", fake({}, mine), "a", 1)).access, "none");
  assert.equal(mine.length, 2);
});

test("if the one question fails, each file is asked about on its own", async () => {
  const db = {
    rpc: async (name) =>
      name === "drive_file_access_many" ? { data: null, error: { code: "PGRST202" } } : { data: "internal", error: null },
  };
  assert.equal((await queueFileAccess("x", db, "a", 1)).access, "internal");
});
