// What test.lannacare.org may be deployed from (#mgdft t3, 2026-12-19).
//
// Lanna's bills@/medical@ mail rules point at the TEST Worker (since 2026-12-16), so a test deploy is live
// mail handling, and a build cut from a branch or a dirty tree leaves the migrations check red against main
// and cannot be reproduced from the repository. Test therefore deploys from a clean main like UAT and
// production, unless the person asks for a branch on purpose with --allow-branch. Plain data, no imports.
export const ALLOW_BRANCH_FLAG = "--allow-branch";

// A detached HEAD is accepted only when it IS origin/main (#tstbd t2): the Pi test clone is detached by design.
export function testDeployProblems({ branch, dirty, allowBranch, head, originMain }) {
  const problems = [];
  if (allowBranch) return problems;
  const detachedAtMain = branch === "HEAD" && !!head && head === originMain;
  if (branch !== "main" && !detachedAtMain) problems.push(branch === "HEAD" ? `detached HEAD is not origin/main` : `on branch ${branch}, not main`);
  if (dirty) problems.push("working tree has uncommitted changes");
  return problems;
}
