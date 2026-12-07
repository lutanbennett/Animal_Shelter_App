// #bkrep: a dump, export or decrypted backup is never written inside the repo.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { insideRepoMessage, isInside } from "./lib/outside-repo.mjs";

const root = resolve(fileURLToPath(import.meta.url), "..", "..");
const run = (script, args) =>
  spawnSync(process.execPath, [join(root, "scripts", script), ...args], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, BACKUP_AGE_RECIPIENT: "" },
  });

test("paths at or below the repo are inside, whatever they are called", () => {
  for (const p of [root, join(root, "Backups"), join(root, "..dumps"), join(root, "a", "b")]) assert.ok(isInside(root, p), p);
});

test("paths beside or above the repo are outside", () => {
  for (const p of [tmpdir(), resolve(root, ".."), `${root}_backups`]) assert.ok(!isInside(root, p), p);
  assert.equal(insideRepoMessage("--local", tmpdir()), null);
});

for (const flag of ["--local", "--local-copy"]) {
  test(`backup.mjs refuses ${flag} inside the repo, naming that flag, before reading any environment`, () => {
    const r = run("backup.mjs", ["--env", "production", flag, "."]);
    assert.equal(r.status, 1, r.stderr);
    assert.ok(r.stderr.startsWith(`${flag} must be outside the repo`), r.stderr);
    assert.equal(r.stdout, "");
  });
}

test("decrypt-backup.mjs will not write plaintext inside the repo", () => {
  const dir = mkdtempSync(join(tmpdir(), "bkrep-"));
  try {
    const file = join(dir, "x.dump.age");
    writeFileSync(file, "not a dump");
    const r = run("decrypt-backup.mjs", [file, "--identity", file, "--out", "restore.dump"]);
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stderr, /--out must be outside the repo/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
