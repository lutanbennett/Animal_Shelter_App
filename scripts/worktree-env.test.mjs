import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { copyDevKey, tokenLine } from "./lib/worktree-env.mjs";

test("takes the token line alone, past a BOM, comments and other secrets", () => {
  const text = "\uFEFFSUPABASE_ACCESS_TOKEN=abc\r\n# SUPABASE_ACCESS_TOKEN=old\r\nRESEND_API_KEY=xyz\r\n";
  assert.equal(tokenLine(text), "SUPABASE_ACCESS_TOKEN=abc");
  assert.equal(tokenLine('SUPABASE_ACCESS_TOKEN=""\n'), null);
  assert.equal(tokenLine("REHEARSAL_SUPABASE_ACCESS_TOKEN=abc\n"), null);
});

function dirs() {
  const root = mkdtempSync(path.join(os.tmpdir(), "wt-env-"));
  const main = path.join(root, "main");
  const tree = path.join(root, "tree");
  mkdirSync(main);
  mkdirSync(tree);
  return { root, main, tree, copy: path.join(tree, ".env.deploy.test") };
}

test("writes only that line into the worktree and never prints the key", () => {
  const { root, main, tree, copy } = dirs();
  writeFileSync(path.join(main, ".env.deploy.test"), "CLOUDFLARE_API_TOKEN=cf\nSUPABASE_ACCESS_TOKEN=secret-key\n");
  const said = copyDevKey(main, tree);
  assert.equal(readFileSync(copy, "utf8"), "SUPABASE_ACCESS_TOKEN=secret-key\n");
  assert.ok(!said.includes("secret-key"));
  rmSync(root, { recursive: true, force: true });
});

test("says so, and writes nothing, when the main checkout has no key", () => {
  const { root, main, tree, copy } = dirs();
  assert.match(copyDevKey(main, tree), /no dev database key.*is missing/);
  writeFileSync(path.join(main, ".env.deploy.test"), "RESEND_API_KEY=x\n");
  assert.match(copyDevKey(main, tree), /has no SUPABASE_ACCESS_TOKEN/);
  assert.equal(existsSync(copy), false);
  rmSync(root, { recursive: true, force: true });
});
