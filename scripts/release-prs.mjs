// exit-ok: every child process is a *Sync call and nothing opens a socket, so no handle is open at process.exit (gh is run through spawnSync)
// Lists the PRs in a release, and refuses to answer when its sources disagree.
//
//   node scripts/release-prs.mjs [<since-sha> [<until-ref>=HEAD]]
//
// <since-sha> is the previous release's deployed SHA. Left out, it is read from
// the newest docs/releases/<date>-<version>.md record's **Commit** line, and the
// script prints which record and SHA it chose before the list. That is right
// while CUTTING the next release; once the in-flight release has its own record,
// pass the previous release's SHA explicitly (the operator's responsibility;
// docs/decisions/2026-11-27-release-prs-default-sha.md). No readable record or
// commit line is exit 2, never a guessed range.
//
// Why this exists: the pre-deploy check in docs/release-smoke-test.md is "every
// PR in this release has a completed test plan", done by hand, against a list of
// PRs. That list used to come from `git log --first-parent`, which cannot see a
// PR whose commits reached main without their own merge commit on the
// first-parent line (a `Merge remote-tracking branch 'origin/main'` that was
// then fast-forwarded, a squash or rebase merge, or a branch that carried
// another's commits). #213 was invisible that way in 0.9.1 — its release was
// nearly recorded as eight PRs, not nine. A hand check against an incomplete
// list passes silently, which is worse than no check.
//
// Two sources, and the second is the one that cannot silently pass:
//   1. Every merge commit in the range whose subject is `Merge pull request
//      #N from owner/branch` — first-parent or not, so a PR merged onto a side
//      line is still found.
//   2. Cross-check: every file ADDED under supabase/migrations/ or
//      docs/test-plans/ in the range must have been introduced by a commit that
//      belongs to one of those PRs (reachable from a PR merge's second parent).
//      An artifact with no PR is a PR the list cannot see. No network, no `gh`.
//
// Exit 0: the list and the artifacts agree. Exit 1: they do not — the message
// names each orphan, and the list must not be pasted into a cut plan until it
// is resolved (find the PR on GitHub and add it by hand, saying so).
// Exit 2: usage or git error.
//
// A squash or rebase merge leaves no merge commit, so a commit that source 2
// finds no PR for is then looked up on GitHub (`gh api repos/{owner}/{repo}/
// commits/<sha>/pulls`) and, if a MERGED PR comes back, added to the list and
// labelled "github" instead of "git". This is the only network call and it is
// best-effort: with `gh` missing, unauthenticated or offline it simply
// resolves nothing, and the script behaves exactly as it did when it was git-only
// (the orphan stays an orphan and the exit is 1). It never makes a cut depend on
// the network, and an orphan GitHub cannot resolve is still a refusal.

import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolveSince } from "./lib/release-records.mjs";

function git(...args) {
  const r = spawnSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) {
    console.error(`git ${args.join(" ")} failed:\n${r.stderr}`);
    process.exit(2);
  }
  return r.stdout;
}

const [arg, until = "HEAD"] = process.argv.slice(2);
if (arg?.startsWith("-")) {
  console.error("usage: node scripts/release-prs.mjs [<since-sha> [<until-ref>=HEAD]]");
  process.exit(2);
}
const resolved = resolveSince({ arg, root: fileURLToPath(new URL("..", import.meta.url)) });
if (resolved.error) {
  console.error(`Cannot default the range start: ${resolved.error}.
Pass the previous release's deployed SHA: node scripts/release-prs.mjs <since-sha> [<until-ref>]`);
  process.exit(2);
}
const since = resolved.sha;
if (resolved.source === "record") {
  console.log(`Range start: ${since.slice(0, 9)}, release ${resolved.version}, from ${resolved.file} (no SHA given; pass one to override).`);
}
const range = `${since}..${until}`;

// 1. PR merge commits anywhere in the range.
const prs = new Map(); // number -> { number, branch, merge, source }
const MERGE = /^Merge pull request #(\d+) from [^/\s]+\/(\S+)/;
for (const line of git("log", "--merges", "--format=%H%x09%s", range).split("\n")) {
  const [sha, subject] = line.split("\t");
  const m = subject && MERGE.exec(subject);
  if (m) prs.set(Number(m[1]), { number: Number(m[1]), branch: m[2], merge: sha, source: "git" });
}

// 1b. A squash/rebase merge leaves no merge commit, but its subject ends "(#N)".
// Read those from git too, so the git-only path still sees a second PR opened
// from a branch an earlier PR already used (#rlprb: #2044 and #2058 shared
// claude/trial-signin-hosts). The branch is not in the subject; GitHub fills it.
const SQUASH = /\(#(\d+)\)\s*$/;
for (const line of git("log", "--no-merges", "--format=%H%x09%s", range).split("\n")) {
  const [sha, subject] = line.split("\t");
  const m = subject && SQUASH.exec(subject);
  if (m && !prs.has(Number(m[1]))) {
    prs.set(Number(m[1]), { number: Number(m[1]), branch: "(branch unknown, git only)", merge: sha, source: "git", squash: true });
  }
}

// A PR owns the commits its merge brought in: reachable from the merge's second
// parent but not its first. Reachability from the second parent alone is too
// loose — a branch that merged origin/main carries every earlier PR's commits
// too, so a missing PR would still look owned by the one that carried it.
const isAncestor = (a, b) =>
  spawnSync("git", ["merge-base", "--is-ancestor", a, b]).status === 0;
function owner(commit) {
  for (const pr of prs.values()) {
    if (pr.squash) { if (pr.merge === commit) return pr; continue; }
    if (isAncestor(commit, `${pr.merge}^2`) && !isAncestor(commit, `${pr.merge}^1`)) return pr;
  }
  return null;
}

// 2. Artifacts added in the range, and who introduced them.
let orphans = [];
let artifacts = 0;
const added = git("log", "--diff-filter=A", "--name-only", "--format=%x00%H", range, "--",
  "supabase/migrations", "docs/test-plans");
for (const block of added.split("\0").slice(1)) {
  const [sha, ...files] = block.split("\n").filter(Boolean);
  for (const file of files) {
    artifacts++;
    if (!owner(sha)) orphans.push({ file, sha });
  }
}

// 3. Ask GitHub about each orphan commit (squash/rebase merges). Best-effort.
function ghPullsFor(sha) {
  const r = spawnSync("gh", ["api", `repos/{owner}/{repo}/commits/${sha}/pulls`], {
    encoding: "utf8", maxBuffer: 16 * 1024 * 1024,
  });
  if (r.error || r.status !== 0) return null; // gh missing, signed out or offline
  try {
    return JSON.parse(r.stdout).filter((p) => p.merged_at);
  } catch {
    return null;
  }
}
const bySha = new Map();
const pullsOf = (sha) => {
  if (!bySha.has(sha)) bySha.set(sha, ghPullsFor(sha));
  return bySha.get(sha);
};
const inRange = (c) => c && isAncestor(c, until) && !isAncestor(c, since);
// Squash PRs read from git have no branch yet: GitHub supplies it (best-effort).
for (const pr of prs.values()) {
  if (!pr.squash) continue;
  const p = (pullsOf(pr.merge) || []).find((x) => x.number === pr.number);
  if (p) { pr.branch = p.head.ref; pr.source = "github"; }
}
if (orphans.length) {
  for (const o of orphans) {
    // Every merged PR GitHub reports for the commit that merged inside the range,
    // not just the first: a second PR from the same branch comes back beside it.
    for (const p of (pullsOf(o.sha) || []).filter((x) => inRange(x.merge_commit_sha))) {
      if (!prs.has(p.number)) prs.set(p.number, { number: p.number, branch: p.head.ref, merge: p.merge_commit_sha, source: "github" });
      o.resolved = true;
    }
  }
  orphans = orphans.filter((o) => !o.resolved);
}

const list = [...prs.values()].sort((a, b) => a.number - b.number);
const firstParent = git("log", "--first-parent", "--merges", "--format=%s", range)
  .split("\n").filter((s) => MERGE.test(s)).length;

console.log(`Release range ${since}..${until}`);
console.log(`PRs in this release: ${list.length}\n`);
for (const p of list) console.log(`- #${p.number}  ${p.branch}  (${p.merge.slice(0, 7)})  [from ${p.source}]`);
const fromGithub = list.filter((p) => p.source === "github").length;
const mergeCommits = list.filter((p) => !p.squash && p.source === "git").length;
if (fromGithub) {
  console.log(`
${fromGithub} PR(s) resolved from GitHub (squash/rebase merge, no merge commit in git); the rest from git.`);
}
if (mergeCommits !== firstParent) {
  console.log(`\n(git log --first-parent shows only ${firstParent}; ${mergeCommits - firstParent} more merge commits found off the first-parent line.)`);
}
const byBranch = new Map();
for (const p of list) {
  if (!p.branch.startsWith("(")) byBranch.set(p.branch, [...(byBranch.get(p.branch) || []), p.number]);
}
for (const [br, nums] of byBranch) {
  if (nums.length > 1) console.log(`\nNOTE: ${nums.map((n) => "#" + n).join(" and ")} share the branch ${br}; both are listed.`);
}
console.log(`\nChecked ${artifacts} added migration/test-plan file(s) against the list.`);

if (orphans.length) {
  console.error(`\nDISAGREEMENT — ${orphans.length} file(s) added in this range belong to no PR above:`);
  for (const o of orphans) console.error(`  ${o.file}  (introduced in ${o.sha.slice(0, 7)})`);
  console.error(
    "\nA PR is missing from the list (squash/rebase merge, or a merge with no PR subject),\n" +
    "or the file was committed straight to main. Find the PR on GitHub, add it by hand and\n" +
    "say so in the release record. Do not tick the pre-deploy test-plan item against this list.");
  process.exit(1);
}
