# Backlog rewrite guard (#bkfmt t1), 2026-12-19

**Decision:** `scripts/check-backlog-reformat.mjs` refuses a commit (pre-commit, `--staged`) or a PR (CI job
`backlog-reformat`, `--base origin/<base>`) that (a) changes more than half the lines of a backlog data file of 100+
lines, or (b) leaves `docs/backlog-tasks.json` in anything but the pinned layout, `JSON.stringify(x, null, 1)` plus a
final newline. Rules are in `scripts/lib/backlog-reformat.mjs`, tested with the real failure (a 2-space re-indent).

**Why:** a 2-space re-indent produced a 6,239-line diff twice in two days; the file is the one every stream must touch, so
a rewrite conflicts with every open branch. The pre-commit hook is shared by every worktree, so it also fires on the
`backlog` branch, which has no PR and no CI.

**Override, and why it is not silent:** `BACKLOG_BULK_REWRITE="<reason>" git commit ...` in the shell, or `[bulk-backlog]`
in the PR title (the CI job is then skipped, visibly, in the title). The check prints the findings and the reason when
overridden, and a PR title is read by the reviewer. A real sweep stays possible; an accident cannot pass unnoticed.

**Departure from the item's text:** the item advised against asserting a fixed indent. The brief for this stream asked for
the one-space check explicitly, and it is what catches the actual failure; the ratio check alone would also catch it, so
the indent rule is a second, named reason in the message. If the format is ever changed on purpose, change the check in
the same commit.

**Proved:** a scratch re-indent of the real file was refused by the real hook (rc=1, both findings printed) and discarded.
**Not caught:** a rewrite spread over several small commits; `backlog-names.json` indent is not pinned.
Not done here: the `groom-backlog` skill one-liners the item mentions (not in this brief's deliverables).
