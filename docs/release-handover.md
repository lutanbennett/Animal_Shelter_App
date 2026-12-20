# Release handover — after 0.59.0, second edition

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-12-19-0-59-0.md` is what actually happened. **This is a delta against the first
`0.59.0` edition, which is still correct: read it for the 15-minute rule, the dry-run artefact shape,
the mail finding and the oldest gaps.** Only what has changed since it was written is below.

**Why there is a second edition with no release between them.** `0.59.0` deployed on 2026-12-19 and
nothing has released since — but **227 commits and 59 merged PRs have landed on `main` in the day
after it**, with nine migrations. The next release's range is already the size of a major one, and
three of the facts the first edition recorded as settled have moved. A release manager opening a
fresh chat would otherwise read a current-looking handover and plan against yesterday's `main`.

**All figures below are measured at `origin/main` = `e12a89f27`, against the `0.59.0` deployed sha
`aa093bff6`.** They are a dated reading, not a standing fact: re-run each command before quoting it.

## 1. THE RANGE WAITING FOR THE NEXT RELEASE — ALREADY MAJOR-SIZED

```
git rev-list --count aa093bff6..origin/main          # 227
git log --oneline aa093bff6..origin/main --merges    # 59
git diff --name-only aa093bff6..origin/main -- supabase/migrations/   # 9: 0580-0588
```

- **19 notes in `unreleased`, and NONE is `platform: true`.** So the mail prediction carries forward
  unchanged from the first edition: **two emails, one per shelter**, with Lanna's own
  `lannacareforanimals@gmail.com` skipped `E_RECIPIENT_NOT_ALLOWED`. Third release running on the same
  reasoning. **Count it again rather than copying this** — the array is read at
  `src/lib/releases.ts:78`.
- **Nine migrations, `0580`-`0588`**, so the next release is a migration release whatever else it
  carries. `0588` is the newest on `main`; `package.json` still says `0.59.0`, as it should before a cut.
- **Major versus minor is still his, and it is the one answer the runbook reserves for him**, together
  with whether it mails. Nothing here pre-empts it.

## 2. THE `0564` REFUSAL IS NOT GONE — IT IS GONE FOR AN INCREMENTAL APPLY AND STILL ARMED FOR A REPLAY

**This is the finding worth the edition.** The first edition's section 2 says *"nothing stopped this
release"* and treats `0.58.0`'s blocker — `0564` refusing until a person loaded a clinic pairing file —
as behind us. `0581_drop_clinic_id_map.sql` landed in this range and drops the table `0564` created.

**It does not remove the refusal.** `0564` still carries, at line 65:

> `raise exception 'clinic_id_map has no entry for % clinic(s): run scripts/load-clinic-pairing.mjs first'`

and `0581`'s own header says so in terms: *"0564 still creates it on a fresh replay and this drops it
straight after, so a replay stays sound."* Sound, yes — **but only once the pairing file exists.**

- **An incremental apply to production, UAT or dev is unaffected.** `0564` is long applied there; the
  runner skips it.
- **A FRESH REPLAY STILL STOPS** — a rebuilt environment, a new shelter's project, and **a UAT refresh
  that replays migrations rather than copying tables**. It needs the gitignored
  `.local/orgcl-pairing.<env>.json` and `node scripts/load-clinic-pairing.mjs --env <env>`, which is a
  person's step, not a release manager's.
- **Do not "tidy" this by editing `0564`.** Applied migrations are never edited. If a replay path is
  ever wanted without the file, that is a new migration and a decision, not a release step.

**And the matching gap IS closed, so stop carrying it:** `0564` promised `private.clinics_pre_0564`
would be dropped "a release later", and `0570` did it inside `0.59.0`. Verified by
`grep -rln clinics_pre_0564 supabase/migrations/`, which names only those two files.

## 3. THE WORKER CHANGED IN THIS RANGE, WHICH MAKES HIS DEPLOY STEP REAL AGAIN

`git log --oneline aa093bff6..origin/main -- worker/` returns **three commits**, touching
`worker/index.mjs` and adding `worker/uat-refresh-plan.mjs`.

- **The production Worker deploy is HIS, by his instruction of 2026-10-02**, and this is the first
  range in several where the Worker has genuinely moved. **Say so at the start of the release, not
  when you reach the step**, so he knows a Worker deploy is coming rather than meeting it late.
- **Test and UAT deploys are Claude's** (2026-11-28), `--plan` first, proven by a real run or a
  readback rather than by reasoning. That has not changed.
- `uat-refresh-plan.mjs` arrived with the UAT-refresh Continue button that is already a note in
  `0.59.0`. Read what it does before the next UAT refresh; do not assume the refresh path is the one
  the last release used.

## 4. THE `At release:` GREP RAN AND CAME BACK CLEAN

The first edition's advice — *"before the apply, grep the backlog tasks for `At release:`"* — was run
here: `grep -c 'At release:' docs/backlog-tasks.json` returns **0**. No task in the backlog is waiting
on a release step.

**That is the outcome to expect, not the outcome to be surprised by.** Keep running it; it costs
seconds, and it is the check that would have caught `0.58.0`'s blocker.

## 5. THE OLDEST GAPS, EACH RE-TESTED RATHER THAN RE-COPIED

The first edition's own rule: *"a gap in this handover is a claim with a date on it"*, and the test is
one command. Both surviving gaps were put through it.

- **The `0.51.0` System status tiles are still unseen on production — NINETEENTH release.**
  `git log --oneline aa093bff6..origin/main -- src/app/admin/status/` returns **0 commits**, and the
  directory does exist (`page.tsx`, `health-tiles.tsx`, `alert-tile.tsx`, `AlertActions.tsx`,
  `CheckNowButton.tsx`), so the empty answer is a real reading and not a wrong path. **Check the path
  resolves before believing an empty log** — that is how a gap gets silently dropped.
- **The two auth-mail Worker secrets are still absent**, so step 2 of *"the two Cloudflare values reach
  the Worker AND the Pi"* (`#nodep`) is still not done. **Still deliberately not folded into a
  release**, for the reason the first edition gives: step 1 would change the one command he has run for
  nineteen releases into one that also pushes secrets, unannounced. His call, with notice.
- **198 notes across nineteen releases have never been read on `/releases`**, and **nothing behind
  sign-in was checked in `0.58.0` or `0.59.0`.** Unchanged; not re-measured here.

## 6. STREAM CLEANUP: A LEFTOVER SHAPE THAT ONLY THE SWEEP CATCHES

Not a release matter, but it is this session's standing job and it recurred three times on 2026-12-20.

**A stream that reruns under a new branch in its old folder leaves two leftovers at once:** a folder
whose name no longer matches its branch (`Animal_Shelter_slip-review-sheet` holding
`claude/slip-review-sheet-followup`), and the original branch with no worktree at all.

- **`worktree.mjs done` cannot see either on its own** — the folder name is refused, and a branch with
  no folder is never looked up. `list` now prints both under their own headings, which is where to read
  them.
- **Clear the folder by BRANCH name**, and the orphan branch with plain `git branch -d` — all three
  were ancestors of `main` with zero commits beyond it, so `-D` was never needed. A branch needing `-D`
  is a squash leftover and wants a spot-check first.
- **Three times in one day means expect it, not investigate it.** Nothing was lost on any of them.

## 7. WHAT IS STILL SETTLED — DO NOT RE-DERIVE IT

Everything in the first edition's section 7 stands and is not repeated here, **except one line that
has expired:** *"`main` held at `aa093bff6` through every deploy, fifth release running"* described
`0.59.0`'s deploy window. `main` is now 227 commits past it. The code-identity check will be a real
comparison in the next release rather than a trivially satisfied one — **read it, do not assume the
cheap outcome.**

Also unchanged and not re-measured: `test-plan` is advisory permanently; `audit` showing `skipped` on a
PR with no `package.json` change is not a pass; every PR merges on green on **your own head commit**;
and a red check is never merged past.
