# 2026-12-17: `worktree.mjs list` tells finished, ran and unopened streams apart (#rsvfn)

Supersedes the "known edge" in `2026-11-23-worktree-reserved-signal.md`: a finished stream no longer reads `reserved`.

A stream merged with a merge commit is 0 commits ahead of `main`, exactly like one nobody started, so git cannot tell
them apart. Two signals do, both readable on this machine:

- **Finished:** one `gh pr list --state all` for the whole listing. The branch name alone is not enough (slugs get
  reused), so the PR must have merged after `.brief.md` was last written. The held column says `finished`.
- **A session ran:** Claude Code's transcripts in `~/.claude/projects/<cwd with non-alphanumerics as '-'>/*.jsonl`.
  One written after the brief means `ran (no PR)` (or names the open or closed PR).
- Otherwise `reserved`.

**Measured 2026-12-17:** all nine stream folders with a session had a transcript folder under that name, each written
after its brief's session began; `pjdat-schema` and `dlnkc-app`, already removed, still had theirs.

**Limits.** The transcript layout is undocumented and old transcripts are cleaned up, and a cloud session leaves none
here. Each of those reads `reserved`, the cautious answer. A brief rewritten after a merge makes the folder unfinished
again, which is right for a re-briefed folder and errs the safe way for a typo fix. `done` is unchanged.
