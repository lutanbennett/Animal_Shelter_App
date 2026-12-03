# Feature test plan — handover-778

## Header

| | |
|---|---|
| Feature | Planner handover edition `778`: a delta against `777` covering twelve planned streams, correcting `777`'s foreground-gates claim, recording the first clean band sweep, and naming the mergeability trap that bit three times |
| Backlog item | `docs/backlog.md` → none. A handover is process bookkeeping and closes no item |
| Branch / worktree | `claude/planner-handover-778` @ `C:\Development\Animal_Shelter_planner-handover-778` |
| Dev server | not started — docs only |
| PR | see the PR for this branch |
| Tested by / date | Claude / 2026-12-03 |
| Carries a migration? | no |
| Tested at SHA | `3a8a1432f` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for — one file, `docs/planner-handover.md`, rewritten as edition `778`, plus this plan
- [x] Files/areas touched listed — `docs/planner-handover.md` and `docs/test-plans/handover-778.md` only
- [x] Cards affected identified — none; no login, card or activity is touched
- [x] Anything explicitly **out of scope** written down — no `docs/release-handover.md` (the release manager's), no backlog edits, no `src/`, `scripts/`, `worker/` or `supabase/` changes, and no change to `.plan-day.md`, which is gitignored. **The bands table in the plan-day skill is NOT edited**, although this edition reports a floor two editions out of date against it — see the verification lines

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch cut from `origin/main` minutes before the commit; `main` had no new commits in between
- [x] `node scripts/gates.mjs`, closing lines exactly as printed:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 83s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 299s
=== gates: test — npm test
=== gates: test exited 0 after 89s
=== gates: build — npm run build
=== gates: build exited 0 after 251s
gates: typecheck=0 lint=0 test=0 build=0
```

  **All four per-gate lines are present, which they were not in `776` or `777`.** Both of those lost
  them to a `| tail -8` pipe and had to say so. **The fix was to redirect the run to a file and grep
  the gate lines out of it** rather than piping the command — recorded here because it is the third
  edition to meet the problem and the first to not have it.

  ⚠ **THE GATES RAN AT `3a8a1432f`, AND THE EDITION WAS AMENDED AFTER THEM**, so this run did not
  cover the PR final tree. **The amendment is markdown prose in `docs/` only** — it cannot reach
  typecheck, lint, test or build — **but the gates block is evidence about the commit it names, not
  about the head**, and saying so is cheaper than implying otherwise. **CI runs the same four gates on
  the head and is the check that covers it.**

  **Two readings in this output change what the edition says, and it was amended rather than left:**
  **the whole run took 722 seconds on a machine with nothing else building**, and **`lint` took 299s,
  longer than the build's 251s.** So the >600s foreground timeout is not purely contention, and the
  edition now says so.

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration. **Production being two migrations behind is REPORTED by this edition, not caused by it**

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, a document read by one chat
- [ ] Data persists — n/a: no UI surface
- [ ] Create / edit / delete — n/a: no UI surface
- [ ] Empty state — n/a: no UI surface
- [ ] Invalid input rejected — n/a: no UI surface
- [ ] Boundary cases — n/a: no UI surface

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing changed | unchanged | n/a: docs only |
| signed out | nothing changed | unchanged | n/a: docs only |

- [ ] Every login above tested — n/a: docs only, no access rule touched
- [ ] A login that should not have access is blocked server-side — n/a: docs only

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: the shelter manual is for shelter users; a planner handover is not in it
- [ ] Translatable strings — n/a: no UI strings
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [ ] The pages nearest the change still work — n/a: no page changed
- [ ] Any shared file touched checked from a second page — n/a: no shared file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — the gates passed on a tree containing only this change

## 7. Documentation

- [ ] Backlog item ticked — n/a: a handover closes no backlog item
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: the handover IS the record
- [x] `README.md` still accurate — untouched and unaffected
- [ ] **Release notes.** n/a: a planner handover; no shelter user would notice it
- [x] Commit messages say why, not just what
- [x] **Claims in the edition were measured, not reasoned** — see below

### Verification specific to this edition

- [x] **Every figure came from a merged PR's `stream-usage:` comment**, read with `gh pr view <n> --json comments` across the twelve PRs in one pass — not from a live process, not from `.plan-day.md`, not from memory
- [x] **THE EDITION'S LEAD IS A CORRECTION OF ITS PREDECESSOR, AND IT WAS COMPUTED, NOT RECALLED.** `777` claimed foreground gates bought 29–42 minutes. The twelve `started=`/`merged=` pairs in this set, **all foreground**, give 26–69. The four batch times are listed in the edition rather than averaged away, and the slow batch is matched against a known cause — a fourth worktree building at the same time, whose build took 597s against a usual 200s
- [x] **The correction is stated as a narrowing, not a reversal** — the mechanism (nothing wakes a session when a background command finishes) is unchanged and the instruction stays. What is withdrawn is the time band `777` attached to it
- [x] **The band verdict was computed per reading.** Eleven usable, **eleven inside**, and the twelfth excluded because its comment says `rescoped=yes` — read off the comment, not chosen to make the sweep clean. **Had it been counted it would have been over by ~1.2k**, and that is said in this plan rather than hidden by the exclusion
- [x] **The clean sweep is explicitly NOT turned into a licence to narrow the rows**, which is the same error three earlier editions made with the floor
- [x] **The floor figures are `tokens − messages` computed from the comments**, twelve of them, listed individually with their three two-fold repeats and **no cause offered**, as the skill requires
- [x] **The production facts were re-read for this edition rather than carried** — `check-production.mjs schema-version` reports `0468` against `main`'s `0470`. **That re-read is itself the fault this edition records**, and the edition tells the next planner to read it again rather than trust the line
- [x] **The `#trlgs` claim is a reading, not an inference** — `check-deployed-hosts.mjs --env production` printed the six-entry allow-list, and the absence of any `trial-*` address is from that output. **The wildcard question is recorded as NOT established** rather than resolved by analogy with test's path wildcard
- [x] **His corrections are quoted verbatim**, because paraphrasing a correction is how it gets softened
- [x] **Length against the ~150-line target — measured, not asserted.** This edition is **169 lines** against `776`’s 162 and `777`’s 164 — **the LONGEST of the three, not the closest**, and that is worth saying plainly rather than spinning. It grew because the gates run produced two readings mid-flight that changed what the edition says, and amending was the honest choice. **A planner wanting it shorter should cut the "process faults of the planner’s own" section to its one-line rule**, which is the longest passage whose value is already captured in a single sentence

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — n/a: nothing deploys; the SHA is in the header
- [ ] Deployed SHA matches — n/a: nothing deploys

### On the deployed build

- [ ] Deployed to test — n/a: docs only, nothing deploys
- [ ] Smoke-tested on test — n/a: docs only, nothing deploys
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing derives a date; the durations are computed from timestamps in the PR comments themselves
- [ ] **Boundary or banding change** — n/a: the edition reports band and floor measurements and **changes no row** in the bands table, which lives in the plan-day skill and is untouched by this branch
- [x] **Evidence pasted into this plan is the tool's actual output, unedited**
- [ ] Public pages re-checked — n/a: public site untouched

### Deploy safety

- [ ] `deploy: production` line read — n/a: nothing deploys
- [ ] `strip-baked-env` seen — n/a: nothing deploys
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code reading it? — n/a: no migration in this PR
- [ ] Production dry-run — n/a: no migration in this PR
- [ ] Destructive migration backup — n/a: no migration in this PR
- [ ] Apply plan stated — n/a: no migration in this PR. The outstanding one is stated in the edition: production at `0468`, `main` at `0470`, both to be applied before the code that reads them deploys

### Rollback

- [ ] Rollback position stated — n/a: a document; revert the commit. A wrong line is corrected by the next edition rather than rolled back

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | `777` attached a 29–42 minute band to the foreground-gates change. This set, all foreground, ran 26–69, so the band was a property of a quiet machine rather than of the change | fixed — corrected as this edition's lead, with all four batch times listed and the contention cause named |
| 2 | high | `gh pr view --json mergeable` returns `UNKNOWN` on a first read; three times this set the second read said `CONFLICTING`. A conflicting PR runs no CI, so its stale green check list reads as a clean merge, and one PR was a read away from merging on it | fixed — written into every brief as "read mergeability twice"; later streams reported reading it two and three times unprompted |
| 3 | high | Two check scripts had been silently useless for weeks — the contrast gate could not see the palettes that are not themes, and `check-card-taps.mjs` died at its own setup after `0392` | fixed in PRs #2035 and #2036; the residual gap (nothing automatic would catch the card-taps check dying again) is recorded as accepted, not solved |
| 4 | medium | The planner quoted a production migration reading across three turns while a peer session changed it underneath, and asked Lutan to authorise work already done | accepted and recorded — the edition carries the rule; no mechanism proposed, because the fault is a habit |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — documents only, and no line of it is visible to a shelter user | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-03

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: documents only

Manual verification by: n/a: nothing to look at, a process document read by one chat

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links the plan
- [ ] Handed to the production release manager — n/a: docs only, nothing deploys

Result: pass

Release manager acknowledgement: n/a: not a release
