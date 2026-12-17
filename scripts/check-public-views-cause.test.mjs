// The REAL check-public-views.mjs against a stand-in Data API, in a throwaway repo where another branch's migration
// created a leaking view: the failure line must say so (#ckdev). No database, nothing shared is touched.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./check-public-views.mjs", import.meta.url));

test("a leaking view from another branch still fails, and the failure names that branch", async () => {
  const dir = mkdtempSync(join(tmpdir(), "pv-cause-"));
  const git = (...args) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "core.hooksPath=none", ...args], { cwd: dir, stdio: "ignore" });
  const server = createServer((req, res) => {
    const path = req.url.split("?")[0];
    const body = path === "/rest/v1/shelters" ? [{ id: "00000000-0000-0000-0000-000000000001", key: "base" }] : path === "/rest/v1/" ? { paths: { "/public_zzz_costs": {} } } : path === "/rest/v1/public_zzz_costs" ? [{ id: 1 }] : null;
    res.writeHead(body ? 200 : 401, { "content-type": "application/json" });
    res.end(JSON.stringify(body ?? { message: "permission denied" }));
  });
  try {
    mkdirSync(join(dir, "supabase", "migrations"), { recursive: true });
    // env.mjs reads it from the working directory.
    copyFileSync(fileURLToPath(new URL("../wrangler.jsonc", import.meta.url)), join(dir, "wrangler.jsonc"));
    git("init", "-q", "-b", "main");
    writeFileSync(join(dir, "supabase", "migrations", "0001_base.sql"), "select 1;\n");
    git("add", "-A");
    git("commit", "-qm", "base");
    git("update-ref", "refs/remotes/origin/main", "HEAD");
    git("checkout", "-qb", "other");
    writeFileSync(join(dir, "supabase", "migrations", "0002_costs.sql"), "create view public_zzz_costs as select 1;\n");
    git("add", "-A");
    git("commit", "-qm", "other");
    git("update-ref", "refs/remotes/origin/claude/other-stream", "HEAD");
    git("checkout", "-q", "main");

    await new Promise((done) => server.listen(0, "127.0.0.1", done));
    const env = {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${server.address().port}`,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "k",
      SUPABASE_SERVICE_ROLE_KEY: "k",
      DEV_SHELTER_ID: "00000000-0000-0000-0000-000000000001",
    };
    const child = spawn(process.execPath, [script], { cwd: dir, env });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    const code = await new Promise((done) => child.on("close", done));
    if (process.env.SHOW_OUTPUT) console.log(out.split("\n").filter((l) => /zzz|LIVE SHARED/.test(l)).join("\n"));

    assert.equal(code, 1);
    assert.match(out, /FAIL {2}public_zzz_costs: anon with NO x-shelter-id reads nothing — 1 row\(s\) — PROBABLY NOT YOURS: .*origin\/claude\/other-stream \(0002_costs\.sql\)/);
    assert.match(out, /LIVE SHARED DEV DATABASE/);
  } finally {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
