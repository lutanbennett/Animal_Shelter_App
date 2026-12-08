// No tracked text file may hold a NUL byte (#nulbn). One NUL makes git call the file binary: its diffs print
// "Bin <n> -> <m> bytes", line-ending conversion stops, and a merge offers "ours or theirs". The code stays valid,
// so typecheck, lint, test and build all pass. src/app/platform/content/page.tsx sat like that for six days.
// To use a NUL as a separator, write it as the escape sequence, not as the byte.
// Judged by extension, because git's own binary guess is the thing the NUL fools.
//
//   node scripts/check-no-nul.mjs

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const TEXT = /\.(ts|tsx|mts|js|jsx|mjs|cjs|json|jsonc|md|css|scss|sql|yml|yaml|toml|sh|ps1|py|service|timer|html|svg|txt|csv|example)$|(^|\/)(\.gitattributes|\.gitignore|\.githooks\/[^/]+)$/i;

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const files = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  .split(String.fromCharCode(0))
  .filter((f) => f && TEXT.test(f));

const bad = [];
for (const file of files) {
  let bytes;
  try {
    bytes = readFileSync(join(root, file));
  } catch (error) {
    if (error.code === "ENOENT") continue; // deleted in the working tree, not yet staged
    throw error;
  }
  const at = bytes.indexOf(0);
  if (at === -1) continue;
  const line = bytes.subarray(0, at).filter((b) => b === 10).length + 1;
  bad.push(`${file}: NUL byte at offset ${at} (line ${line})`);
}

if (bad.length) {
  console.error(`FAIL  ${bad.length} tracked text file(s) hold a NUL byte, so git treats them as binary:`);
  for (const b of bad) console.error(`  ${b}`);
  console.error("Write it as an escape in the source, or remove it. (UTF-16 files also land here: save as UTF-8.)");
  process.exitCode = 1;
} else {
  console.log(`no-nul: ${files.length} tracked text files, none holds a NUL byte`);
}
