# Feature test plan — handover-read-before-pull

## Header

| | |
|---|---|
| Feature | A planner must not read `docs/planner-handover.md` before pulling `main` (`#hvstl`) |
| Backlog item | `#hvstl`, ticked |
| Branch / worktree | `claude/handover-read-before-pull` @ `C:\Development\Animal_Shelter_handover-read-before-pull` |
| Dev server | not started — no UI surface |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-09 |
| Carries a migration? | no |
| Tested at SHA | `293e427eb` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the skill reads the handover after the pull, a script reports a stale local copy, the preflight calls it, and every edition carries a verify line
- [x] Files/areas touched listed — `.claude/skills/plan-day/SKILL.md`, `scripts/check-handover-fresh.mjs`, `scripts/lib/handover-fresh.mjs`, its test, `scripts/check-planner-preflight.mjs`, `docs/planner-handover.md`, a decision file, `docs/backlog.md` (tick)
- [x] Roles affected identified — none: planning tooling only
- [x] Anything explicitly **out of scope** written down — `check-release-handover.mjs` untouched; no CI check added; nothing in `src/`

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — already up to date with `origin/main`
- [x] `node scripts/gates.mjs` — see the PR body for the four exit codes, read from the output file
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number correct — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — `node scripts/check-handover-fresh.mjs` prints CURRENT; the preflight prints the new ok line and the all-clear
- [ ] Data persists — n/a: no stored data
- [ ] Create / edit / delete all exercised — n/a: no UI surface
- [ ] Empty state renders sensibly — n/a: no UI surface
- [x] Invalid input is rejected — an unreadable ref reports UNKNOWN, never CURRENT (`scripts/check-handover-fresh.test.mjs`)
- [x] Boundary cases checked — fixture both ways: equal is CURRENT, local 786 vs ref 787 is STALE naming both; a test fails if `git show` replaces `git grep`

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| any | n/a | no app access changes | n/a — no UI or policy touched |

- [ ] Every role above tested — n/a: no app surface
- [ ] A role that should not have access is blocked server-side — n/a: no access rule

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — the preflight still runs to its end and prints its other checks
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — sync brought nothing

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` — `#hvstl`
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-09-planner-handover-freshness-advisory.md`
- [x] `README.md` still accurate — it does not mention planner tooling
- [ ] **Release notes.** — n/a: it governs how work is planned, not what ships
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned** — the fixture test and the live preflight run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no dates derived
- [ ] **Boundary or banding change** — n/a: no threshold
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — n/a: none pasted
- [ ] Public pages re-checked after a cache purge — n/a: public site untouched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [ ] Migration and reader in one PR? — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Production backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated — revert the PR; nothing deployed depends on it

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | none | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-09

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: no UI surface

Manual verification by: n/a: no UI surface

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: planning tooling, nothing to release

Result: pass

Release manager acknowledgement: n/a: not yet released
