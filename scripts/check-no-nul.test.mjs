import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./check-no-nul.mjs", import.meta.url));

test("a tracked text file holding a NUL fails; a binary file holding one does not", () => {
  const dir = mkdtempSync(join(tmpdir(), "no-nul-"));
  const git = (...args) => execFileSync("git", args, { cwd: dir, stdio: "ignore" });
  const run = () => spawnSync(process.execPath, [script], { cwd: dir, encoding: "utf8" });
  const nul = String.fromCharCode(0);
  try {
    git("init", "-q");
    writeFileSync(join(dir, "ok.tsx"), "const a = 1;\n");
    writeFileSync(join(dir, "photo.png"), `PNG${nul}`);
    git("add", "-A");
    assert.equal(run().status, 0);

    writeFileSync(join(dir, "page.tsx"), `line one\nconst k = "a${nul}b";\n`);
    git("add", "-A");
    const bad = run();
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /page\.tsx: NUL byte at offset 21 \(line 2\)/);
    assert.doesNotMatch(bad.stderr, /photo\.png/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
