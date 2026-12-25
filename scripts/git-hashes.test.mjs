import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { gitHashes } from "./lib/git-hashes.mjs";

const FILE = "supabase/migrations/0637_website_draft_allowed_keys.sql";

test("hashes a list of paths longer than Windows allows on a command line", () => {
  const paths = Array.from({ length: 2000 }, () => FILE);
  assert.ok(paths.join(" ").length > 32_767);
  const { hashes, error } = gitHashes(paths);
  assert.equal(error, null);
  assert.equal(hashes.length, paths.length);
  const one = spawnSync("git", ["hash-object", FILE], { encoding: "utf8" }).stdout.trim();
  assert.ok(hashes.every((hash) => hash === one));
});

test("different files get different ids, in the order given", () => {
  const { hashes, error } = gitHashes([FILE, "package.json", FILE]);
  assert.equal(error, null);
  assert.equal(hashes[0], hashes[2]);
  assert.notEqual(hashes[0], hashes[1]);
});

test("a path git cannot read is an error, never a short list passed as complete", () => {
  assert.ok(gitHashes([FILE, "supabase/migrations/not-here.sql"]).error);
});
