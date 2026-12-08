#!/usr/bin/env node
/**
 * A fixed Drive folder name is written in src/lib/google/drive-folders.ts and
 * nowhere else (#drtre, docs/drive-folder-convention.md).
 *
 *   node scripts/check-drive-folder-names.mjs          check
 *   node scripts/check-drive-folder-names.mjs --list   the inventory: each name and every file:line that uses it
 *
 * Fails on (a) a folder helper called with a quoted name, and (b) a constant
 * named *_FOLDER or *_PATH, or FOLDER, given a quoted capitalised value,
 * outside the module. It does NOT see a name written inside a Drive query
 * string or request body (scripts/lib/backup-folder.mjs does that for
 * "Backups"), or one held in a differently named variable. Reads files only.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";

const MODULE = "src/lib/google/drive-folders.ts";
const SELF = "scripts/check-drive-folder-names.mjs";
const walk = (dir, out = []) => {
  for (const n of readdirSync(dir)) {
    if (n === "node_modules") continue;
    const p = `${dir}/${n}`;
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|mjs)$/.test(n) && !/\.test\.mjs$/.test(n)) out.push(p);
  }
  return out;
};
const files = ["src", "scripts", "worker"].flatMap((d) => walk(d)).filter((f) => f !== MODULE && f !== SELF);
const read = (f) => readFileSync(f, "utf8");

const CALL = /\b(?:findOrCreateFolder|findFolderByName|createFolder|folderIn|findFolder)\([^()\n]*?,\s*["']/g;
const CONST = /\bconst\s+(?:\w+_)?(?:FOLDER|PATH)\s*=\s*\[?\s*["'][A-Z]/g;

if (process.argv.includes("--list")) {
  const sources = files.map((f) => [f, read(f).split("\n")]);
  for (const [, name, value] of read(MODULE).matchAll(/^export const (\w+) = (.*?)(?: as const)?;/gm)) {
    console.log(`${name} = ${value}`);
    const word = new RegExp(`\\b${name}\\b`);
    for (const [f, lines] of sources) {
      lines.forEach((l, i) => {
        if (word.test(l) && !/^\s*(import|export \{)/.test(l)) console.log(`    ${f}:${i + 1}`);
      });
    }
  }
} else {
  const faults = [];
  for (const f of files) {
    const src = read(f);
    for (const re of [CALL, CONST]) {
      for (const m of src.matchAll(re)) faults.push(`${f}:${src.slice(0, m.index).split("\n").length}  ${m[0].trim()}`);
    }
  }
  if (faults.length) {
    console.error(`Drive folder names written outside ${MODULE}:\n  ${faults.join("\n  ")}`);
    process.exitCode = 1;
  } else {
    console.log(`ok: no Drive folder name is written outside ${MODULE}`);
  }
}
