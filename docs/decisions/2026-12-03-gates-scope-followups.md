# gates.mjs: scope first, guard second; say when behind (#gtmod, #gtsyn)

**#gtmod.** The `node_modules/.bin` guard used to run before the scoping, so a documents-only branch in a
fresh worktree was refused before the classifier could say "nothing to run". The order is now: build the gate
list, scope it, then check the binaries **only if at least one gate will run**. The guard's text, exit code (2)
and the files it checks are unchanged; no flag bypasses it. A run that executes any gate (including `--all`,
`--plan`, or an unreadable diff, where nothing is skipped) still gets the refusal.

**#gtsyn.** Option (b) was already true: `changedFiles()` in `scripts/check-docs-only.mjs` diffs against
`git merge-base HEAD origin/main`, not the tip, so a stale branch does not inherit others' files. Reproduced
10 commits behind: a docs-only branch still got four skips. The reported 396-second build therefore came from a
different cause (probably a merge of `main` into the branch or a ref not yet fetched) and is not established here.
Option (a) is added: when `HEAD..origin/main` is non-empty, one line says how far behind and that `sync` may
change the answer. It prints whatever the scoping decides.

What the classifier compares against: the merge-base with `origin/main`, plus uncommitted and untracked files.
CI is untouched (no workflow edited).
