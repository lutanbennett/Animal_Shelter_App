# release-prs.mjs lists a second PR from the same branch (#rlprb)

**Fault:** #2044 and #2058 both came from `claude/trial-signin-hosts`. #2058 was a squash merge; the
cross-check found its test-plan commit an orphan and asked GitHub, but kept only the first PR GitHub
returned for that commit, which was #2044 (already listed). So #2058 vanished and the exit code stayed 0.

**Fix, extending the `#opsrm` path rather than adding a parallel one:**
- git-only: every non-merge commit whose subject ends `(#N)` is a squash PR, keyed by number
  (branch shown as unknown, since git does not record it);
- GitHub: every merged PR whose merge commit is inside the range is taken, not `[0]`, and squash
  PRs get their branch filled in;
- a `NOTE:` line prints when two listed PRs share a branch.

**Figure:** over `94140ad93..c6c9becde` the script printed 42 before the change (without #2058) and
prints 43 after. The item's "42 with both present" was a planner's figure built on an old count; it
was not forced to 42.
