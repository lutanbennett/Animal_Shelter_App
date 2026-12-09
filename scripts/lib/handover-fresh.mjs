// Is the working tree's docs/planner-handover.md the newest edition on origin/main?
//
// The remote copy is read with `git grep`, NEVER `git show <ref>:<path>`: in Git Bash that argument is
// rewritten as a Windows path list, exits non-zero with an error a pipe hides, and looks exactly like
// "no answer" - a check built on it reports fresh every time (CLAUDE.md, "A trap in this shell").
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const FILE = "docs/planner-handover.md";
const EDITION = /^# Planner handover\b.*?edition `(\d+)`/;

export const editionOf = (line) => {
  const m = EDITION.exec(line ?? "");
  return m ? Number(m[1]) : null;
};

export function checkHandoverFresh(root, ref = "origin/main") {
  let local = null;
  try {
    local = editionOf(readFileSync(join(root, FILE), "utf8").split(/\r?\n/)[0]);
  } catch {}
  if (local === null) return { status: "UNKNOWN", local, remote: null, detail: `no edition line in the local ${FILE}` };
  let remote = null;
  try {
    const out = execFileSync("git", ["-C", root, "grep", "-h", "-m1", "^# Planner handover", ref, "--", FILE], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    remote = editionOf(out.split(/\r?\n/).find(Boolean));
  } catch {}
  if (remote === null) return { status: "UNKNOWN", local, remote, detail: `could not read ${ref}'s copy (run git fetch, then retry)` };
  if (local < remote) return { status: "STALE", local, remote, detail: `this checkout holds edition ${local}; ${ref} holds ${remote}. Pull before quoting it.` };
  return { status: "CURRENT", local, remote, detail: `edition ${local} matches ${ref}` };
}
