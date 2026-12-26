// Advisory (#cfsiz t3): a PR that adds a dependency to package.json prints the installed size of each
// new one, so "a new library states its size first". Always exits 0; it informs, it never blocks.
//   node scripts/check-new-dependency-size.mjs [--base origin/main]
import { execSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { exitWith } from "./lib/exit.mjs";

const i = process.argv.indexOf("--base");
const base = i > 0 ? process.argv[i + 1] : "origin/main";
const names = (j) => ({ ...(j.dependencies ?? {}), ...(j.devDependencies ?? {}) });
let before;
try {
  before = names(JSON.parse(execSync(`git show ${base}:package.json`, { encoding: "utf8", env: { ...process.env, MSYS_NO_PATHCONV: "1" } })));
} catch {
  console.log(`new-dependency-size: could not read package.json on ${base}; nothing checked.`);
  await exitWith(0);
}
const now = JSON.parse(readFileSync("package.json", "utf8"));
const prod = new Set(Object.keys(now.dependencies ?? {}));
const dirSize = (d) => readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? dirSize(join(d, e.name)) : statSync(join(d, e.name)).size), 0);
const added = Object.keys(names(now)).filter((k) => !(k in before));
if (!added.length) console.log("new-dependency-size: no dependency added.");
for (const k of added) {
  const dir = join("node_modules", k);
  const size = existsSync(dir) ? `${(dirSize(dir) / 1048576).toFixed(1)} MiB installed` : "not installed here (run npm ci)";
  console.log(`new-dependency-size: ${k} (${prod.has(k) ? "production: may grow the Worker, which is limited to 64 MiB" : "dev only: not in the Worker"}): ${size}`);
}
