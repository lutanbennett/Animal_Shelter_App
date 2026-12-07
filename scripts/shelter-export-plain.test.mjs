import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { plainRefusal } from "./lib/shelter-export.mjs";

const ok = { requestId: "11111111-2222-3333-4444-555555555555", outDir: "x", prove: false, readable: true };

test("plain mode needs a request id, --out and --readable", () => {
  assert.equal(plainRefusal(ok), null);
  for (const bad of [{ requestId: null }, { requestId: "--readable" }, { prove: true }, { outDir: null }, { readable: false }]) {
    assert.ok(plainRefusal({ ...ok, ...bad }), JSON.stringify(bad));
  }
});

test("the script refuses a bare --plain-for-request before reading anything", () => {
  const r = spawnSync(process.execPath, ["scripts/shelter-export.mjs", "--shelter", "x", "--out", "../zz-never", "--readable", "--plain-for-request"], { encoding: "utf8" });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /needs the id of an export request/);
});

test("without the flag the output is still encrypted, and the flag asks the database", () => {
  const s = readFileSync("scripts/shelter-export.mjs", "utf8");
  assert.match(s, /plainAsked \? Buffer\.from\(bytes\) : Buffer\.from\(await encryptBackup\(bytes, recipients\)\)/);
  assert.match(s, /plain and status = 'claimed'/);
});
