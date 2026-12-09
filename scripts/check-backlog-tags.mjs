// exit-ok: every child process is a *Sync call and nothing opens a socket, so no handle is open at process.exit
// A pull request cannot leave a backlog tag saying something the item no longer means (2026-12-01,
// docs/decisions/2026-12-01-backlog-tag-guard.md). For every item in docs/backlog.md whose line this
// PR changed:
//   - still open, prose changed, tag byte-identical  -> FAIL (change the tag, or re-stamp since:)
//   - ticked in this PR and still tagged              -> notice only (no reader shows it)
//   - new item                                        -> not judged here (check-backlog-waiting does)
//
//   node scripts/check-backlog-tags.mjs                       # merge-base(origin/main, HEAD) vs HEAD
//   node scripts/check-backlog-tags.mjs --base <ref> [--head <ref>]
//   node scripts/check-backlog-tags.mjs --staged              # HEAD vs the staged copy (.githooks/pre-commit)
//
// --staged (2026-12-09) closes the `backlog` branch gap: it compares HEAD with the index, needs no network, and exits 3 on a
// finding (what the hook reads). Exit 1 is a crash, which the hook lets through.
//
// Reads COMMITTED content only, bare or with --base: an uncommitted edit is not seen. The bare form
// differs from CI only in which base it defaults to (CI passes origin/<base branch>).
import { execFileSync } from "node:child_process";
import { compareBacklog } from "./lib/backlog-tag-guard.mjs";

const FILE = "docs/backlog.md";
const args = process.argv.slice(2);
const opt = (name, dflt) => (args.includes(name) ? args[args.indexOf(name) + 1] : dflt);
const base = opt("--base", process.env.GITHUB_BASE_REF ? `origin/${process.env.GITHUB_BASE_REF}` : "origin/main");
const head = opt("--head", "HEAD");
const STAGED = args.includes("--staged");
const git = (a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

let mergeBase = "HEAD";
try {
  if (!STAGED) mergeBase = git(["merge-base", base, head]).trim();
} catch {
  console.error(`check-backlog-tags: cannot find a merge-base of ${base} and ${head}. Fetch it first (CI needs fetch-depth: 0).`);
  process.exit(1);
}
const show = (rev) => {
  try {
    return git(["show", rev === "INDEX" ? `:${FILE}` : `${rev}:${FILE}`]);
  } catch {
    return "";
  }
};

const { faults, notices, counted } = compareBacklog(show(mergeBase), show(STAGED ? "INDEX" : head));
console.log(
  (STAGED ? `check-backlog-tags: staged ${FILE} against HEAD: ` : `check-backlog-tags: ${FILE} at ${head} against merge-base ${mergeBase.slice(0, 8)} (${base}): `) +
    `${counted.changedOpen} open item(s) changed, ${counted.ticked} ticked, ${counted.added} added.`,
);
if (!STAGED) console.log(
  "check-backlog-tags: LIMIT - this reads a pull request's diff only. Edits made on the `backlog` branch reach main by " +
    "`git merge backlog` with no PR, and this check never sees them.",
);
for (const n of notices) console.log(`check-backlog-tags: notice - ${n.msg}`);
if (faults.length === 0) {
  console.log("check-backlog-tags: every changed item's tag was changed, re-stamped or removed.");
  process.exit(0);
}
console.log(`\ncheck-backlog-tags: ${faults.length} item(s) whose tag no longer matches this PR's edit:`);
for (const f of faults) console.log(`  - ${f.msg}`);
process.exit(STAGED ? 3 : 1);
