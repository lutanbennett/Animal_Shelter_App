import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./check-drive-ai-boundary.mjs", import.meta.url));

/** A throwaway repo holding the innocent shape plus `extra`, run through the check. */
function run(extra = {}) {
  const dir = mkdtempSync(join(tmpdir(), "drive-ai-"));
  const files = {
    "src/lib/google/drive.ts": "export const getDriveClient = () => 1;\n",
    "src/lib/archive/archive-deceased-resident.ts": 'import { getDriveClient } from "@/lib/google/drive";\n',
    // Innocent: the one allowed edge, a type-only import, and a comment that names the forbidden things.
    "src/app/assistant/actions.ts":
      'import { a } from "@/lib/archive/archive-deceased-resident";\nimport type { D } from "@/lib/google/drive";\n// never alt=media\n',
    ...extra,
  };
  try {
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, name)), { recursive: true });
      writeFileSync(join(dir, name), text);
    }
    execFileSync("git", ["init", "-q"], { cwd: dir });
    execFileSync("git", ["add", "-A"], { cwd: dir, stdio: "ignore" });
    return spawnSync(process.execPath, [script], { cwd: dir, encoding: "utf8" });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("the allowed archive edge, type imports and comments pass", () => {
  const result = run();
  assert.equal(result.status, 0, result.stderr);
});

test("a skill that reads a local copy passes", () => {
  const result = run({
    ".claude/skills/load/SKILL.md": "Run the script's stage command, then open each local copy with Read. Never open it in Drive.\n",
  });
  assert.equal(result.status, 0, result.stderr);
});

const allowed = {
  "a skill reading through the Drive connector": [".claude/skills/load/SKILL.md", "Read each file with the Drive connector's `read_file_content`.\n"],
  "a skill reading the Pi mirror": [".claude/skills/load/SKILL.md", "Open the copy under lanna-mirror.\n"],
  "a model call reading the mirror": ["scripts/read-bills.mjs", 'const dir = process.env.MIRROR_DEST;\nawait fetch("http://localhost:11434/api/chat");\n'],
  "a suggest function taking a Drive id": ["src/lib/uploads/s.ts", "export function suggestType(driveFileId: string) {}\n"],
};
for (const [name, [file, text]] of Object.entries(allowed)) {
  test(`passes: ${name}`, () => {
    const result = run({ [file]: text });
    assert.equal(result.status, 0, result.stderr);
  });
}

const violations = {
  "a skill fetching from the Drive REST API": [
    ".claude/skills/load/SKILL.md",
    "curl https://www.googleapis.com/drive/v3/files/ID\n",
  ],
  "the assistant importing Drive": ["src/lib/assistant/files.ts", 'import { getDriveClient } from "@/lib/google/drive";\n'],
  "the assistant reaching Drive through a helper": [
    "src/lib/assistant/files.ts",
    'import { a } from "../archive/archive-deceased-resident";\n',
  ],
  "extraction downloading from Drive": [
    "scripts/extract-invoices.mjs",
    "await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`);\n",
  ],
};

for (const [name, [file, text]] of Object.entries(violations)) {
  test(`fails: ${name}`, () => {
    const result = run({ [file]: text });
    assert.equal(result.status, 1, result.stdout);
    assert.ok(result.stderr.includes(file), result.stderr);
  });
}
