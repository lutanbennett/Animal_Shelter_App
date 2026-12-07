// Refuse to write a database dump, an export or a decrypted backup inside the repo (#bkrep).
// The repository is public, so one `git add -A` would publish whatever lands in it.
// docs/decisions/2026-12-07-backup-path-guard.md
//
// "The repo" is the checkout this script runs from AND every other worktree git knows about:
// on 2026-12-05 `--local C:Backups` (the shell ate the separator) landed in whichever checkout
// the shell was in, which need not be the one the script came from.

import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

/** This checkout plus git's other worktrees. Without git (or outside a checkout), just this one. */
export function repoRoots() {
  const r = spawnSync("git", ["-C", SCRIPT_ROOT, "worktree", "list", "--porcelain"], { encoding: "utf8" });
  const listed = r.status === 0 ? r.stdout.split(/\r?\n/).filter((l) => l.startsWith("worktree ")).map((l) => l.slice(9)) : [];
  return [SCRIPT_ROOT, ...listed.map((p) => resolve(p))];
}

/** Follow links in the part of the path that exists, so a junction into the repo is seen for what it is. */
function real(path) {
  try {
    return realpathSync.native(path);
  } catch {
    const parent = dirname(path);
    return parent === path ? path : join(real(parent), basename(path));
  }
}

/**
 * Whether `target` is `root` or below it. Only ".." itself, "../..." or another drive is outside:
 * a folder merely named "..x", or holding a ":" (legal on the Pi), is still inside.
 */
export function isInside(root, target) {
  const rel = relative(real(resolve(root)), real(resolve(target)));
  return !(rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel));
}

/** The refusal to print for `flag value`, or null when the path is outside every checkout. */
export function insideRepoMessage(flag, value, roots = repoRoots()) {
  const root = roots.find((r) => isInside(r, value));
  return root ? `${flag} must be outside the repo (${root}); "${value}" means ${resolve(value)}.` : null;
}
