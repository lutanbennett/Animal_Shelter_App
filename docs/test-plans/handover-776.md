# Feature test plan — handover-776

## Header

| | |
|---|---|
| Feature | Planner handover edition `776`: a delta against `775` that corrects its "buildable backlog is essentially empty" headline with his own correction and its cause, measures thirty-six merged PRs, and retires `774`'s open-design-question premium by name |
| Backlog item | `docs/backlog.md` → none. A handover is process bookkeeping and closes no item |
| Branch / worktree | `claude/planner-handover` @ `C:\Development\Animal_Shelter_planner-handover` |
| Dev server | not started — docs only |
| PR | see the PR for this branch |
| Tested by / date | Claude / 2026-12-02 |
| Carries a migration? | no |
| Tested at SHA | `e0953cc2a` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what was asked for — one file, `docs/planner-handover.md`, rewritten as edition `776`
- [x] Files/areas touched listed — `docs/planner-handover.md` and this plan only
- [x] Cards affected identified — none; no login, card or activity is touched
- [x] Anything explicitly **out of scope** written down — no `docs/release-handover.md` (the release manager's), no backlog edits (his `#tstrm` ruling was recorded on the `backlog` branch separately, commit `8d3640947`), no `src/`, `scripts/`, `worker/` or `supabase/` changes, and no change to `.plan-day.md`, which is gitignored and stays so

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch cut from `origin/main` minutes before the commit
- [x] `node scripts/gates.mjs`, closing lines exactly as printed:

```
=== gates: build exited 0 after 207s

gates: typecheck=0 lint=0 test=0 build=0
```

  **The three earlier per-gate lines are absent because the run was piped through `tail -8`, which
  discarded them — not because they were omitted.** The summary line is the one that carries all four
  exit codes, and it reads `typecheck=0 lint=0 test=0 build=0`. **Said plainly rather than reconstructing
  three lines from memory**, which would have been indistinguishable from the real output.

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
- [x] **Claims in commit messages and the edition were measured, not reasoned** — see the verification lines below

### Verification specific to this edition

- [x] **Every figure came from a merged PR's `stream-usage:` comment**, read with `gh pr view <n> --json comments` across #1960–#1994 in one pass — not from a live process, not from `.plan-day.md`, and not from memory. That is also why the figures survived: four of the sessions concerned are archived or long since compacted
- [x] **The in-band / over / under verdict was computed from those comments, not inherited.** Nineteen readings, eleven in band, five over, three under; each over and under is named in the edition with its figure and its band
- [x] **The 210k split was checked in both directions before it was written as a finding** — the three bands topping at or above 230k are the three unders, and the five overs are all on bands topping at or below 210k, with no reading on either side of the split contradicting it
- [x] **The exclusions were read off the comments rather than assumed**: `compacted=yes` on five, `rescoped=yes` on four, `band=unmeasured` on the planner's and the Backlog manager's own windows, and four PRs with no comment at all. **#1992's is named as permanently unreadable** because its stream was archived before finishing, which is the one failure mode the PR-comment mechanism does not survive
- [x] **`775`'s owed list is answered item by item, and the ones this session did not read say so** — five of seven are marked UNREAD and carried rather than quietly dropped or reported as checked
- [x] **The one live fact asserted about a worktree was read, not reasoned** — `node scripts/worktree.mjs list` was run; it is where the `0.52.0` folder's "2 commits not in main — do NOT done" warning, the fourteen leftovers, and `signin-link-build`'s held state come from
- [x] **`console-host-attach-schema` is reported GONE from a reading of that same listing**, not from assuming `775`'s owed item was actioned
- [x] **Nothing is asserted that was not established.** The late-floor rise (three readings at 96.6k–105.5k) is labelled **not established** with the open question left for the next planner, rather than turned into a cause
- [x] **His quoted words are verbatim**, including the UPS stop-order and the `waiting:lutan` ruling, which are quoted because paraphrasing a correction is how it gets softened
- [x] **Length against the ~150-line target — measured, not hidden.** This edition is **162 lines**, against `775`'s 161. **The target is still exceeded, for the third edition running**, and the reason is recorded here rather than in the document: thirty-six PRs and six plans in one session is the largest span any edition has covered. **A planner who wants it shorter should drop the per-PR exclusion list first**, which is the longest passage that is pure bookkeeping

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — n/a: nothing deploys; the SHA is in the header
- [ ] Deployed SHA matches — n/a: nothing deploys

### On the deployed build

- [ ] Deployed to test — n/a: docs only, nothing deploys
- [ ] Smoke-tested on test — n/a: docs only, nothing deploys
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing derives a date; the dates in the document are stated, not computed
- [ ] **Boundary or banding change** — n/a: the bands quoted are a report of measurements. The edition retires `774`'s premium and recommends against wide bands, but **changes no row in the bands table**, which lives in the skill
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
| 1 | high | `775` led with "the buildable backlog is essentially empty", which was wrong within a day. Its cause was that items needing only an answer were tagged `waiting:lutan`, so the tag counts misreported how much work existed | fixed — corrected as this edition's lead, with his ruling quoted and the instrument to use instead named |
| 2 | medium | `774`'s +10–15k premium for a brief naming an open design question has now failed to fire across three complete sets. Left standing, it would have read most of this set as under-run | fixed — retired by name in this edition, with the instinct behind it kept as a question in the skill |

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
