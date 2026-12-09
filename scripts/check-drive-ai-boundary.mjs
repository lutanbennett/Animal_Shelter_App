// The assistant never fetches, lists or opens Drive files, and nothing that calls a model or extracts from a file
// reads from Drive or from the Pi's mirror of it (#wsadd, docs/decisions/2026-12-08-drive-ai-terms-rules.md).
//
// ROOTS: the assistant's folders, any file that calls a model, and any file with "extract" in its path. Each root's
// imports are followed; reaching a Drive or mirror reader, by import or by literal URL/path, fails.
// ONE EXCEPTION, by edge and not by module: the assistant's death write runs the same deceased archive as the page
// does, after a person confirms. Nothing from it reaches the model. Do not add another without a decision file.
//
// SKILLS: a skill is instructions to an AI session, so no file under .claude/skills/ may name a Drive connector tool,
// a Drive REST URL or the mirror. There is no comment stripping there: say what not to do without the tool's name.
//
//   node scripts/check-drive-ai-boundary.mjs

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, posix } from "node:path";

const ASSISTANT = /^src\/(app|lib|components)\/assistant\//;
const EXTRACTION = /extract/i;
const MODEL_CALL = /chat\/completions|\/api\/(chat|generate)\b|:11434\b|(from\s*|import\s*\(\s*)["'][^"']*\/llm(-openai)?(\.ts)?["']/;
const READERS = /^(src\/lib\/google\/drive\.ts|src\/lib\/photos\/serve-photo\.ts|src\/lib\/mirror-read\.ts|scripts\/pi\/drive-[a-z-]+\.mjs)$/;
const LITERALS = /googleapis\.com\/(upload\/)?drive|alt=media|MIRROR_DEST|lanna-mirror/;
const CONNECTOR_TOOLS =
  /(?<![a-z0-9])(read_file_content|download_file_content|search_files|list_recent_files|list_file_revisions|get_file_metadata|get_file_permissions|list_shared_drives|get_shared_drive_metadata|copy_file|create_file|update_file|trash_file|share_file)(?![a-z0-9_])/;
const ALLOWED_EDGES = new Set(["src/app/assistant/actions.ts -> src/lib/archive/archive-deceased-resident.ts"]);
// ORDER (2026-12-09): a function that suggests or extracts must take the arrival copy, never a Drive file id; and no file may
// name both the Pi arrival folder and the mirror, so no reader can reach both. By hand: what a caller passes in.
const DRIVE_ID_INTO_MODEL = /\b(suggest|extract|classify|guess)\w*\s*\(\s*_?\w*(driveFileId|drive_file_id|fileId)\b/i;
const ARRIVAL = /ARRIVAL_DIR|lanna-arrival/;
const MIRROR = /MIRROR_DEST|lanna-mirror/;
const SELF = "scripts/check-drive-ai-boundary.mjs";

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const files = new Set(
  execFileSync("git", ["ls-files", "-z", "src", "worker", "scripts"], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
    .split(String.fromCharCode(0))
    .filter((f) => /\.(ts|tsx|mts|js|jsx|mjs|cjs)$/.test(f) && !/\.test\.\w+$/.test(f) && f !== SELF),
);

const cache = new Map();
/** Source without comments, so a file may talk about the rule. A `//` after a quote or colon is left alone. */
function code(file) {
  if (!cache.has(file)) {
    let text = "";
    try {
      text = readFileSync(join(root, file), "utf8");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    cache.set(file, text.replace(/^\s*\/\*[\s\S]*?\*\//gm, "").replace(/(^|\s)\/\/.*$/gm, "$1"));
  }
  return cache.get(file);
}

const IMPORT = /(?:\b(?:import|export)\s+(type\s+)?[^;"'()]*?\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["']([^"']+)["']/g;
function imports(file) {
  const out = [];
  for (const [, typeOnly, spec] of code(file).matchAll(IMPORT)) {
    if (typeOnly) continue; // erased at build: it reads nothing
    let base;
    if (spec.startsWith("@/")) base = `src/${spec.slice(2)}`;
    else if (spec.startsWith(".")) base = posix.join(posix.dirname(file), spec);
    else continue;
    const hit = ["", ".ts", ".tsx", ".mjs", ".js", "/index.ts", "/index.tsx"].map((e) => base + e).find((c) => files.has(c));
    if (hit) out.push(hit);
  }
  return out;
}

const roots = [...files].filter((f) => ASSISTANT.test(f) || EXTRACTION.test(f) || MODEL_CALL.test(code(f)));
const bad = [];
for (const start of roots) {
  const queue = [[start]];
  const seen = new Set([start]);
  while (queue.length) {
    const chain = queue.shift();
    const file = chain.at(-1);
    const found = READERS.test(file) ? "a Drive or mirror reader" : code(file).match(LITERALS)?.[0];
    if (found) {
      bad.push(`${chain.join(" -> ")}  [${found}]`);
      break;
    }
    for (const next of imports(file)) {
      if (seen.has(next) || ALLOWED_EDGES.has(`${file} -> ${next}`)) continue;
      seen.add(next);
      queue.push([...chain, next]);
    }
  }
}

for (const f of files) {
  const c = code(f);
  if (DRIVE_ID_INTO_MODEL.test(c)) bad.push(`${f}  [a suggest/extract function takes a Drive file id: it must take the arrival copy]`);
  if (ARRIVAL.test(c) && MIRROR.test(c)) bad.push(`${f}  [names both the Pi arrival folder and the Drive mirror]`);
}

const skills = execFileSync("git", ["ls-files", "-z", ".claude/skills"], { cwd: root, encoding: "utf8" })
  .split(String.fromCharCode(0))
  .filter(Boolean);
for (const file of skills) {
  let text;
  try {
    text = readFileSync(join(root, file), "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    continue;
  }
  const found = text.match(CONNECTOR_TOOLS)?.[0] ?? text.match(LITERALS)?.[0];
  if (found) bad.push(`${file}  [a skill sends a session to Drive or the mirror: ${found}]`);
}

if (!roots.some((f) => ASSISTANT.test(f))) bad.push("no assistant files found: if the assistant moved, move ASSISTANT in this check with it");

if (bad.length) {
  console.error(`FAIL  ${bad.length} path(s) let the assistant, a model call, extraction or a skill reach Drive or the Pi mirror:`);
  for (const b of bad) console.error(`  ${b}`);
  console.error("Extract from the locally staged bytes, before the original goes to Drive.");
  console.error("Why: docs/decisions/2026-12-08-drive-ai-terms-rules.md");
  process.exitCode = 1;
} else {
  console.log(`drive-ai-boundary: ${roots.length} assistant, model-calling and extraction files and ${skills.length} skill file(s), none reaches Drive or the mirror`);
}
