// RELAXED 2026-12-18 (docs/decisions/2026-12-18-drive-ai-rules-relaxed.md): a model MAY read a shelter's own stored files, from its own
// Drive through a Google MCP (the Drive connector) or from the Pi mirror. What stays guarded is Addendum item 1: a tool that is or is driven by
// an AI model must reach Workspace through a Google MCP, so our own code that calls a model, extracts, or is the assistant must not call the Drive API.
//
// ROOTS: the assistant's folders, any file that calls a model, and any file with "extract" in its path. Each root's
// imports are followed; reaching a Drive API reader, by import or by literal Drive URL, fails. The mirror is no longer guarded.
// ONE EXCEPTION, by edge and not by module: the assistant's death write runs the same deceased archive as the page
// does, after a person confirms. Nothing from it reaches the model. Do not add another without a decision file.
//
// SKILLS: a skill may use the Drive connector (a Google MCP) and the mirror, but may not name a Drive REST URL (item 1).
//
//   node scripts/check-drive-ai-boundary.mjs
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, posix } from "node:path";

const ASSISTANT = /^src\/(app|lib|components)\/assistant\//;
const EXTRACTION = /extract/i;
const MODEL_CALL = /chat\/completions|\/api\/(chat|generate)\b|:11434\b|(from\s*|import\s*\(\s*)["'][^"']*\/llm(-openai)?(\.ts)?["']/;
const READERS = /^(src\/lib\/google\/drive\.ts|src\/lib\/photos\/serve-photo\.ts|scripts\/pi\/drive-[a-z-]+\.mjs)$/;
const LITERALS = /googleapis\.com\/(upload\/)?drive|alt=media/;
const ALLOWED_EDGES = new Set(["src/app/assistant/actions.ts -> src/lib/archive/archive-deceased-resident.ts"]);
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
    const found = READERS.test(file) ? "a Drive API reader" : code(file).match(LITERALS)?.[0];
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
  const found = text.match(LITERALS)?.[0];
  if (found) bad.push(`${file}  [a skill calls the Drive REST API, not a Google MCP: ${found}]`);
}

if (!roots.some((f) => ASSISTANT.test(f))) bad.push("no assistant files found: if the assistant moved, move ASSISTANT in this check with it");

if (bad.length) {
  console.error(`FAIL  ${bad.length} path(s) let the assistant, a model call, extraction or a skill call the Drive API:`);
  for (const b of bad) console.error(`  ${b}`);
  console.error("Reach Drive through a Google MCP (the Drive connector), or read the shelter's own copy.");
  console.error("Why: docs/decisions/2026-12-18-drive-ai-rules-relaxed.md");
  process.exitCode = 1;
} else {
  console.log(`drive-ai-boundary: ${roots.length} assistant, model-calling and extraction files and ${skills.length} skill file(s), none calls the Drive API`);
}
