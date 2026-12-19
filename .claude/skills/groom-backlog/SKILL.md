---
name: groom-backlog
description: Groom the backlog properly - check every TASK for belonging, duplication, sequence, stale text, wrong state, broken blockedBy, fake blockers and whether it is system work at all, then sync and republish the page. Use when the user asks to groom the backlog, tidy or clean up the items or tasks, re-prioritise, or says the tasks look wrong or out of sequence.
---

# Groom the backlog

**A groom is not a reorder.** Lutan, 2026-12-11, after a round that sorted seven items and
left their task lists untouched:

> *"Can we add this check to your grooming, when I ask for a groom we should be checking
> the tasks and making sure they are clean."*

He was right to ask. In the same breath he had found the real problem himself — *"we seem
to have tasks out of sequence and potentially tasks in there that don't belong (things like
determine which locations belong to which utility bill)"* — and both items he named were
full of faults a sort would never have touched.

**Why the tasks and not the titles:** an item's state **is** the state of its first open
task, and anyone skimming reads the task list as the work remaining. A list with strays,
duplicates and stale numbers makes an item look blocked, or five times bigger than it is —
and nobody re-reads a task they believe is already with someone else.

## Where things live

- `docs/backlog.md`, `docs/backlog-names.json`, `docs/backlog-tasks.json`, all on the
  **`backlog` branch**, checked out at `C:\Development\Animal_Shelter_Backlog`. Those three
  files are the whole allowance on that branch; everything else needs a PR.
- Edit them **with a script in the scratchpad**, never `node -e` with backticks in double
  quotes (bash eats them and silently empties the terms), and write `"\n"` — the file is
  pinned to LF by `.gitattributes`.
- `node scripts/gen-backlog.mjs . .local/backlog.html` renders the page Lutan reads. The
  first argument is a **checkout path**, and `.local/gen-backlog.mjs` is a stale trap.

## THE TEN CHECKS, on every item you touch

Each one is paid for by a real fault, named so nobody argues with it.

1. **Does each task belong to this item's subject?** Seven tasks on `#bbase` ("base data
   before the upload") were importer or correction work and moved to `#blimp` and `#bedit`.
2. **Are two tasks the same job?** One stated a problem (*"not one row carries a
   photo_filename"*), another did the work (*"join each image to its row"*). Fold the
   statement into the work and tick it.
3. **Is the same fact tracked on two ITEMS?** `bill_accounts.account_ref` **is** the meter
   number, so `#bbase`'s *account references* and `#mtred`'s *meter numbers* were one fact
   in two places. Decide which item owns it and delete the other.
4. **Are several tasks one visit?** Five separate paper-file questions became **one session
   with the Director**. Nobody makes five trips to the same filing cabinet, and five open
   tasks read as five separate waits on five different people.
5. **Is a concluded finding still open?** An investigation that has answered gets **ticked**.
   Leaving it open is how an item comes to read as though it still has nineteen things to do.
6. **Does the order match the dependencies?** The converter preview sat last and belongs
   first: you preview before you load.
7. **Does any task's text contradict a later measurement?** *"Join by date and amount"* —
   the filename carries no amount. *"The 78 rows"* — the file says 117. **A task written
   before a measurement does not update itself.**
8. **Is the state right?** Watch for a `lutan` that needs no hands (an ANSWER is `buildable`
   with the options written in), a `person` that is really an `event`, a `parked` he has
   since re-raised, and — the quiet one — **a `parked` sitting FIRST while buildable work
   hides underneath it**, because the first open task sets the item's state.
9. **Does every `blockedBy` still make sense?** It names a stable id (`<item>.t<n>`), so a tick or
   insert cannot re-aim it and `check-backlog-tasks` refuses one naming nothing. A new task takes
   the id one past its item's highest; never renumber or reuse one.
10. **Is the claimed blocker real, and is it system work at all?** One task said it *"needs
    the shelter Drive credentials this folder lacks"*; the production dry run ran first time
    from the main checkout and reported nothing to do. And Lutan's own test, from `#chpap`:
    *"if it's outside the system then I don't think we should be tracking it here"* — **if
    nobody can do it in the app AND the app cannot see whether it was done, it does not
    belong on this backlog.**

## Finish every groom the same way

1. The five checkers, from the backlog worktree:
   `check-backlog-ids`, `-titles`, `-waiting`, `-tasks`, `-sections` — all five, every time.
   A script that edits `docs/backlog-tasks.json` writes `JSON.stringify(t, null, 1) + "\n"` (one space);
   `check-backlog-reformat` in the pre-commit hook refuses any other layout (`#bkfmt`).
2. One commit per subject, **naming every item id it touches** (the commit-msg hook refuses
   a commit that changes an item its message does not name).
3. The sync, both directions, and **prove it**: `git rev-list --count origin/main..origin/backlog`
   and the reverse must both be `0`.
4. Regenerate and republish the page, and grep the file you are about to send — `wfilter`,
   `data-wstate` and `class="nm"` all non-zero, with `class="nm"` equal to the open-item count.

## What a groom is NOT

- **Not a rewrite of the item's prose.** Lutan, after an item grew from 1,116 to 16,420
  characters across eleven notes: *"There was only one action on that backlog item when I
  checked it, why are there now more."* Fold notes together; never append a sixth.
- **Not a place to fix the code.** The backlog manager files it; a stream builds it.
- **Not a reason to re-ask him anything.** Read the item's tail and `CLAUDE.md` first: a
  stream retitling an item *"needs Lutan's ruling"* is not evidence that it does.
