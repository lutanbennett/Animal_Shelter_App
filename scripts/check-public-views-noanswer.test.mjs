// The REAL check-public-views.mjs against a stand-in Data API that sometimes does not answer (#pvfnc t2): an unanswered
// request is retried, then reported as inconclusive, never as a leak and never as a pass. No database.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { isNoAnswer } from "./lib/no-answer.mjs";

test("a gateway error is no answer; a database error is one", () => {
  assert.ok(isNoAnswer(503, "<html>"));
  assert.ok(isNoAnswer(429, "{}"));
  assert.ok(isNoAnswer(500, JSON.stringify({ code: "57014" })));
  assert.ok(isNoAnswer(503, JSON.stringify({ code: "PGRST002" })));
  assert.ok(!isNoAnswer(500, JSON.stringify({ code: "P0001" })));
  assert.ok(!isNoAnswer(401, "{}"));
});

test("unanswered requests are retried, then inconclusive, never FAIL and never ok", async () => {
  const seen = {};
  const server = createServer((req, res) => {
    const path = req.url.split("?")[0];
    const hit = `${req.method} ${path}`;
    seen[hit] = (seen[hit] ?? 0) + 1;
    if (path === "/rest/v1/rpc/zzz_down") return req.socket.destroy();
    // A refused write that never gets judged: before #pvfnc a 503 here counted as "refused".
    if (req.method === "PATCH" && path === "/rest/v1/fixed_outgoings") return void res.writeHead(503).end("gateway");
    if (path === "/rest/v1/zzz_flaky" && seen[hit] === 1) return void res.writeHead(502).end("gateway");
    const body =
      path === "/rest/v1/shelters" ? [{ id: "00000000-0000-0000-0000-000000000001", key: "base" }]
      : path === "/rest/v1/" ? { paths: { "/zzz_flaky": {}, "/rpc/zzz_down": {} } }
      : null;
    res.writeHead(body ? 200 : 401, { "content-type": "application/json" });
    res.end(JSON.stringify(body ?? { message: "permission denied" }));
  });
  try {
    await new Promise((done) => server.listen(0, "127.0.0.1", done));
    const env = {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${server.address().port}`,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "k",
      SUPABASE_SERVICE_ROLE_KEY: "k",
      DEV_SHELTER_ID: "00000000-0000-0000-0000-000000000001",
    };
    const script = fileURLToPath(new URL("./check-public-views.mjs", import.meta.url));
    const child = spawn(process.execPath, [script], { env });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    assert.notEqual(await new Promise((done) => child.on("close", done)), 0);

    assert.match(out, /\?\? {4}zzz_down\(\): anon EXECUTE is refused: inconclusive, no answer \(.* after 3 tries\)/);
    assert.equal(seen["POST /rest/v1/rpc/zzz_down"], 3);
    assert.doesNotMatch(out, /(ok|FAIL) +zzz_down/);
    assert.match(out, /ok {4}zzz_flaky: anon SELECT is refused/); // one retry was enough
    assert.match(out, /\?\? {4}fixed_outgoings: anon PATCH is refused: inconclusive, no answer \(HTTP 503/);
    assert.doesNotMatch(out, /(ok|FAIL) +fixed_outgoings: anon PATCH/);
    assert.match(out, /INCONCLUSIVE/);
    assert.doesNotMatch(out, /all ok/);
  } finally {
    server.close();
  }
});
