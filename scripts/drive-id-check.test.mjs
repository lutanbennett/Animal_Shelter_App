import { test } from "node:test";
import assert from "node:assert/strict";
import { askAll, batchBody, chunks, classify, parseBatch, summarise, DRIVE_ID_COLUMN } from "./lib/drive-id-check.mjs";

const fine = { status: 200, body: { trashed: false } };
const refusal = (status, reason) => ({ status, body: { error: { errors: [{ reason }] } } });
const nowait = { wait: async () => {} };

test("classify: resolves, gone and could not ask never cross", () => {
  assert.equal(classify(fine).group, "resolves");
  assert.deepEqual(classify({ status: 200, body: { trashed: true } }), { group: "gone", why: "trashed" });
  assert.deepEqual(classify(refusal(404, "notFound")), { group: "gone", why: "404" });
  for (const a of [refusal(401, "authError"), refusal(403, "insufficientPermissions"), refusal(403, "userRateLimitExceeded"), { status: 429 }, { status: 500 }, { status: 200 }, undefined]) {
    assert.equal(classify(a).group, "unasked");
  }
});

test("batching: 100 at a time, repeats asked once", async () => {
  assert.deepEqual(chunks([1, 2, 3], 2), [[1, 2], [3]]);
  const sent = [];
  const ids = Array.from({ length: 250 }, (_, i) => `id${i}`);
  const out = await askAll([...ids, ...ids], async (b) => { sent.push(b.length); return new Map(b.map((id) => [id, fine])); }, nowait);
  assert.deepEqual(sent, [100, 100, 50]);
  assert.equal(out.size, 250);
});

test("retries only what was rate limited, and gives up as could not ask", async () => {
  const sent = [];
  const out = await askAll(["ok", "busy", "once", "denied"], async (b) => {
    sent.push(b);
    return new Map(b.map((id) => [id, id === "ok" ? fine : id === "denied" ? refusal(403, "insufficientPermissions") : id === "once" && sent.length > 1 ? fine : { status: 429 }]));
  }, { attempts: 3, ...nowait });
  assert.deepEqual(sent.slice(1), [["busy", "once"], ["busy"]]);
  assert.equal(out.get("once").group, "resolves");
  assert.equal(out.get("busy").group, "unasked");
  assert.equal(out.get("denied").group, "unasked");
});

test("a batch that throws or says nothing is could not ask", async () => {
  const thrown = await askAll(["a"], async () => { throw new Error("offline"); }, { attempts: 2, ...nowait });
  assert.deepEqual(thrown.get("a"), { group: "unasked", why: "offline" });
  const silent = await askAll(["a"], async () => new Map(), { attempts: 2, ...nowait });
  assert.equal(silent.get("a").group, "unasked");
});

test("multipart: request is GETs, reply is matched by Content-ID, not by order", () => {
  const body = batchBody(["abc", "d/e"], "b1");
  assert.match(body, /GET \/drive\/v3\/files\/abc\?/);
  assert.match(body, /files\/d%2Fe\?/);
  assert.ok(body.endsWith("--b1--"));
  const part = (i, status, json) => `--r1\r\nContent-Type: application/http\r\nContent-ID: <response-item-${i}>\r\n\r\nHTTP/1.1 ${status} X\r\nContent-Type: application/json\r\n\r\n${json}\r\n`;
  const reply = part(1, 404, '{"error":{"errors":[{"reason":"notFound"}]}}') + part(0, 200, '{"id":"abc","trashed":false}') + "--r1--";
  const out = parseBatch(reply, "multipart/mixed; boundary=r1", ["abc", "d/e"]);
  assert.equal(classify(out.get("abc")).group, "resolves");
  assert.equal(classify(out.get("d/e")).group, "gone");
  assert.equal(parseBatch("junk", "text/html", ["abc"]).size, 0);
});

test("summary: only a gone id fails the run", () => {
  const row = (group) => ({ table: "t", column: "drive_file_id", group });
  assert.equal(summarise([row("resolves"), row("unasked")]).exitCode, 0);
  const s = summarise([row("resolves"), row("gone"), row("unasked")]);
  assert.equal(s.exitCode, 1);
  assert.deepEqual(s.columns.get("t.drive_file_id"), { resolves: 1, gone: 1, unasked: 1 });
});

test("columns: the two odd names are caught, a folder name or a timestamp is not", () => {
  const re = new RegExp(DRIVE_ID_COLUMN);
  for (const c of ["drive_file_id", "label_drive_file_id", "drive_folder_id", "drive_root_folder_id", "file_drive_id", "attached_drive_file_id"]) assert.ok(re.test(c), c);
  for (const c of ["sub_folder", "project_folder_id", "drive_saved_at", "drive_id"]) assert.ok(!re.test(c), c);
});
