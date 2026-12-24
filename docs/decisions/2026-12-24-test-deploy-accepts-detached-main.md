# Test deploy accepts a detached HEAD equal to origin/main (#tstbd t2)

The Pi's test clone is detached by design, so `deploy.mjs --env test` refused it and a stream had to
pass `--allow-branch`, the flag meant for real branches. `testDeployProblems` now takes `head` and
`originMain` and accepts `branch === "HEAD"` only when `head === originMain`.

- `deploy.mjs` runs `git fetch --quiet origin main` first, so a stale `origin/main` cannot pass or fail a checkout wrongly.
- Still refused: a dirty tree (even detached at main), a detached HEAD at any other commit, a named branch even when its tip equals main (that is a branch on purpose, `--allow-branch`).
- Production and UAT use the separate GUARDED path (`deploy.mjs`, "deploys only from a clean, pushed main"); untouched.
- Tests: `scripts/lib/test-deploy-guard.test.mjs` (8 cases).
