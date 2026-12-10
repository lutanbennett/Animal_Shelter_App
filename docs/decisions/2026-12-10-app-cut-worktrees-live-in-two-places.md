# The desktop app cuts worktrees in TWO places, and only one was ever known (2026-12-10)

**Lutan asked a plain question — *"What is `Animal_Shelter_App-worktrees` for?"*** — after watching
`/clean-streams` clear a 3.0 GB folder out of it. Answering it properly turned up a stale
instruction, and then a latent fault that was worse than the instruction.

## What is true

The desktop app cuts its own spare checkout for a session when it is configured that way, and it
uses **two locations, side by side. Neither replaced the other.**

| Where | Recorded in |
| --- | --- |
| `<repo>/.claude/worktrees/<name>` | `docs/test-plans/check-harness-crashes.md`; two cost 1 GB (2026-10-22) |
| `<repo>-worktrees/<name>`, a **sibling** of the repo | `docs/test-plans/alert-test-relay.md` (19 Oct), `status-health-endpoint.md` (6 Nov), `who-does-what-save-fix.md` (25 Oct), `activities-rulings-build.md` (12 Nov), `expense-less-precise-schema.md` (10 Dec) |

**The dates overlap, which is the point.** The sibling location is recorded from 19 October, three
days *before* the 22 October note about the in-repo one. So this is not a migration, and must never
be "tidied" down to one path. Which location the app picks is intermittent, like whether it cuts one
at all (2026-10-16: two sessions of nine).

**I first told Lutan the app had *moved* where it puts them. That was wrong**, and the dates above
are what corrected it. Worth recording because the wrong version is the intuitive one.

## Two faults, and the second is the one that mattered

**1. `worktree.mjs list` showed a spare checkout as though it were a stream.** `worktrees()` filtered
spares with `/\.claude/worktrees/` alone, so a sibling-location worktree fell through the filter
meant to hide it and appeared in the table with `(detached)` where a branch should be. Cosmetic, but
it is why one sat unswept for seven weeks at 3.0 GB with its PR long merged.

**2. `husks()` reported the app's holder folder as a husk — and husks are proposed for deletion.**
`Animal_Shelter_App-worktrees` begins with `FOLDER_PREFIX`, holds no `.git` of its own, and is no
registered worktree. Those were exactly the three conditions, so it qualified. `/clean-streams`
proposes every husk and `done <name>` removes one, so **with a live app-cut session inside it, one
confirmation would have deleted that session's working folder.** It was empty when this was found,
which is the only reason it cost nothing.

Fault 2 was not in the question Lutan asked and was not visible from the skill at all. It was found
by reading the script that the skill depends on, which is the habit worth keeping.

**It had also been masked.** In the four `/clean-streams` rounds that morning I truncated `list` with
`head -10`/`head -12`, which cut the husks section off every time. A fault that only shows in output
nobody reads is indistinguishable from no fault.

## What changed

- **`scripts/lib/spare-checkout.mjs` (new)** — `isSpareCheckout(dir)` and `isSpareHolder(name)`. Its
  own module because `worktree.mjs` runs its CLI at load, so nothing in it can be imported by a test.
- **`scripts/worktree.mjs`** — `worktrees()` and `husks()` call those instead of matching one path.
- **`scripts/spare-checkout.test.mjs` (new)** — 14 assertions, in the `scripts/*.test.mjs` glob that
  `npm test` already runs.
- **`.claude/skills/clean-streams/SKILL.md`** — four places, listed below.

**The test is the CONTAINING folder, never the leaf.** A stream lives at
`<development root>/Animal_Shelter_<feature>`, whose containing folder is the development root, so no
stream can match however its feature is named — `Animal_Shelter_tidy-worktrees` is in the test for
that reason. Matching the leaf would hide a real stream from `list`, which is the opposite fault and
a worse one.

## What the skill got wrong, in four places

1. **(a) named only the in-repo location.** Now a table of both, with the dated evidence.
2. **(c) looked in one folder** for pruned leftovers. Now `ls` both.
3. **The removal guard said "never remove a worktree that is not under `.claude/worktrees/`."** That
   guard exists to stop raw git being pointed at a *stream's* folder. As written it made the
   legitimate 3.0 GB removal read as forbidden. Now it names both locations and says what the guard
   is actually for.
4. **The front-matter description** named one location, so a session deciding whether the skill
   applies was told the wrong thing before reading a line of it.

Two things were added that are not path fixes:

- **`list` is no longer where you spot one.** It now hides both locations on purpose, so the
  `git worktree list` sweep is the only thing that sees them. Said explicitly, because the old text
  let a reader think `list` might show one.
- **`git worktree remove` can leave a husk of its own.** On 2026-12-10 it cleared 3.0 GB and left an
  empty `.next` tree — zero files, 20 KB of empty directories. Check and finish the job rather than
  leaving a half-gone folder for the next sweep.

## How it was proved

**Old script against new, same git registry, same folder, one minute apart.** The old one prints
`Animal_Shelter_App-worktrees [empty]` under *"Husks — folders git no longer tracks (clear with 'done
<name>')"*; the new one prints no husks. The stream table is byte-identical, so nothing was hidden
that should be shown.

**One honest aside about measuring.** The first run of the path cases was `node -e "..."` from Git
Bash and two of ten failed — the two holding `C:\...`. That was Git Bash rewriting the argument into
a Windows path list, not the code. Run from a file, all ten passed. `CLAUDE.md` already warns about
this for `git show <rev>:<path>`; it bites any argument with a colon and a backslash, and **it fails
in the direction that looks like a bug in your own change.** The committed test builds its
backslashes with `String.fromCharCode(92)` so it cannot happen again.

## Not done, on purpose

`worktree.mjs done` still cannot act on an app-cut worktree, and the skill still uses raw git for
them. Teaching `done` about folders the app owns and reaps itself would make us responsible for
something another program manages. The raw-git exception stays confined to step 1b.
