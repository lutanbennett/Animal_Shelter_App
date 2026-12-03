# Feature test plan — handover-777

## Header

| | |
|---|---|
| Feature | Planner handover edition `777`: a delta against `776` covering seventeen planned streams across six batches, reporting the foreground-gates measurement, a ~15k rise in the measured floor, and eight corrections from Lutan that share one cause |
| Backlog item | `docs/backlog.md` → none. A handover is process bookkeeping and closes no item |
| Branch / worktree | `claude/planner-handover-777` @ `C:\Development\Animal_Shelter_planner-handover-777` |
| Dev server | not started — docs only |
| PR | see the PR for this branch |
| Tested by / date | Claude / 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | `007295fe1` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for — one file, `docs/planner-handover.md`, rewritten as edition `777`, plus this plan
- [x] Files/areas touched listed — `docs/planner-handover.md` and `docs/test-plans/handover-777.md` only
- [x] Cards affected identified — none; no login, card or activity is touched
- [x] Anything explicitly **out of scope** written down — no `docs/release-handover.md` (the release manager's), no backlog edits, no `src/`, `scripts/`, `worker/` or `supabase/` changes, and no change to `.plan-day.md`, which is gitignored and stays so. **The bands table in the plan-day skill is NOT edited**, although this edition reports a floor movement against it — see the verification lines

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch cut from `origin/main` minutes before the commit; `main` had no new commits in between
- [x] `node scripts/gates.mjs`, closing lines exactly as printed:

```
=== gates: build exited 0 after 597s

gates: typecheck=0 lint=0 test=0 build=0
```

  **The three earlier per-gate lines are absent because the run was piped through `tail -8`, which
  discarded them — not because they were omitted.** The summary line carries all four exit codes and
  reads `typecheck=0 lint=0 test=0 build=0`. **Said plainly rather than reconstructing three lines
  from memory**, which would be indistinguishable from the real output. **This is the second edition
  running to lose them the same way; the fix is to stop piping the command, not to retype the lines.**

  **The build took 597 seconds against a usual ~200**, and exceeded the 600000 ms foreground timeout,
  so this run finished in the background. **That is itself evidence for defect 1**: three sibling
  streams were building on the same machine, and a `next build` cannot start while another holds
  `node_modules`. The contention is real and measured, not inferred.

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
- [ ] Production apply plan — n/a: no migration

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
- [ ] Non-obvious design choices added as a new file in `docs/decisions/` — n/a: the handover IS the record, and a decision file about writing one would be bookkeeping about bookkeeping
- [x] `README.md` still accurate — untouched and unaffected
- [ ] **Release notes.** n/a: a planner handover; no shelter user would notice it
- [x] Commit messages say why, not just what
- [x] **Claims in the edition were measured, not reasoned** — see the verification lines below

### Verification specific to this edition

- [x] **Every figure came from a merged PR's `stream-usage:` comment**, read with `gh pr view <n> --json comments` across the seventeen PRs in one pass — not from a live process, not from `.plan-day.md`, and not from memory
- [x] **The wall-clock table is computed from the comments' own `started=` and `merged=` fields**, not from when the planner noticed a stream finish. The split between the two groups is the batch in which the foreground-gates instruction first appeared in the briefs, which is a fact about the briefs, not a reinterpretation after the result
- [x] **The in-band verdict was computed per reading, not inherited.** Fourteen usable, twelve inside, one over by 5k and one under by 7k, each named in the edition with its figure
- [x] **The three exclusions were read off the comments** — `rescoped=yes` on `audit-row-scope`, `console-attach-press` and `contact-ids-schema` — rather than chosen to improve the result
- [x] **The floor figures are `tokens − messages` computed from the comments**, thirteen of them, listed individually in the edition rather than summarised. **The three-fold repeat of 105,878 is recorded with no cause offered**, as the skill requires
- [x] **The edition explicitly does NOT move the scale rows**, and says why: twelve of fourteen landed inside them, so the floor rise is not evidence against them. That is the standing rule the last three handovers were warned about
- [x] **The eight corrections are quoted verbatim where he spoke**, including the two sentences that name the fault, because paraphrasing a correction is how it gets softened
- [x] **The production facts asserted were re-read at the end of the session, not carried**: `0.52.1` and schema `0468`, read with `check-production.mjs schema-version` and `apply-migrations.mjs --env production`, which reported `0 pending`. **That re-read is itself correction number 8**, and the edition says so
- [x] **The three live streams are named as having no figures**, rather than left to look lost
- [x] **Length against the ~150-line target — measured, not hidden.** This edition is **164 lines**. **The target is exceeded for the fourth edition running**, and the reason is recorded here rather than in the document: seventeen streams and two releases in one session is the largest span any edition has covered. **A planner who wants it shorter should drop the eight-item correction list to its one-sentence rule**, which is the longest passage whose value is already captured in a single line

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — n/a: nothing deploys; the SHA is in the header
- [ ] Deployed SHA matches — n/a: nothing deploys

### On the deployed build

- [ ] Deployed to test — n/a: docs only, nothing deploys
- [ ] Smoke-tested on test — n/a: docs only, nothing deploys
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing derives a date; the dates and durations are computed from timestamps stated in the PR comments themselves
- [ ] **Boundary or banding change** — n/a: the edition reports a floor measurement and explicitly changes no row in the bands table, which lives in the plan-day skill and is untouched by this branch
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block above is unedited
- [ ] Public pages re-checked — n/a: public site untouched

### Deploy safety

- [ ] `deploy: production` line read — n/a: nothing deploys
- [ ] `strip-baked-env` seen — n/a: nothing deploys
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code reading it? — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — n/a: a document; revert the commit, no database, Worker or app effect. A wrong line is corrected by the next edition rather than rolled back

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | high | Streams were taking 61–69 minutes against a usual 22–43, with unchanged token counts. The cause was backgrounding `gates.mjs` and ending the turn: nothing wakes a session when a background command finishes, and the planner is only woken when every stream idles, so fast streams were held by slow siblings | fixed — foreground gates written into every brief from batch 4 on, and the measurement recorded in this edition |
| 2 | high | The planner proposed fixing that by skipping the local gates and reading CI instead, which would have broken the test plan's gates block | fixed before it shipped — caught by reading `docs/test-plan-template.md`, and recorded in the edition as a wrong turn not to repeat |
| 3 | high | Eight statements of system status were made from stale or second-hand readings, including telling Lutan production needed a migration that a peer session had already applied | accepted and recorded — the edition carries the rule that would have caught all eight; no mechanism is proposed, because the fault is a habit rather than a missing instrument |
| 4 | medium | All three of batch 1's sessions died on their first turn because `start_session` was given `sonnet-5-5` instead of `claude-sonnet-5-5`, and the call succeeded anyway | fixed same session — corrected and recorded in memory; the edition names the trap that a successful start does not prove the dials |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — documents only, and no line of it is visible to a shelter user | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-02

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: documents only

Manual verification by: n/a: nothing to look at, a process document read by one chat

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links the plan
- [ ] Handed to the production release manager — n/a: docs only, nothing deploys

Result: pass

Release manager acknowledgement: n/a: not a release
