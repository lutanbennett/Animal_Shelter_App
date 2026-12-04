# Feature test plan — interpreter-manual-topic

## Header

| | |
|---|---|
| Feature | Manual topic on setting up an interpreter login from the existing translation cards, plus the decision file recording it |
| Backlog item | `docs/backlog.md` → **#intpl** (reworded on the backlog branch, left open for the multi-language half) |
| Branch / worktree | `claude/interpreter-manual-topic` @ `C:\Development\Animal_Shelter_interpreter-manual-topic` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3006` |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-04 |
| Carries a migration? | no |
| Tested at SHA | `c0d62cec2` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a manual topic and a decision file showing the shelter half of #intpl needs no code
- [x] Files/areas touched listed — `src/lib/manual/en.ts` (one new topic), `docs/decisions/2026-12-04-interpreter-logins-need-no-new-access.md`, this plan
- [x] Cards affected identified — none change; the topic is adminOnly, so it is for Admin and nothing else is granted
- [x] Anything explicitly **out of scope** written down — per-language cards, the translations migration and locales.ts are not touched

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main merged, already up to date
- [x] `node scripts/gates.mjs` ends with the gates line:

```
=== gates: typecheck exited 0 after 13s
=== gates: lint exited 0 after 146s
=== gates: test exited 0 after 77s
=== gates: build exited 0 after 101s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `apply-migrations.mjs --status` reviewed — n/a: no migration
- [ ] `apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [ ] Happy path works end to end — n/a: documentation only; the driven check below proves what the cards reach
- [ ] Data persists — n/a: nothing is saved
- [ ] Create / edit / delete all exercised — n/a: nothing is saved
- [ ] Empty state renders sensibly — n/a: no new screen
- [ ] Invalid input is rejected — n/a: no input
- [ ] Boundary cases checked — n/a: no input

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `view_translations` | /management/translations, /management | opens, Translations tile only | as expected |
| exactly `view_translations` | /contacts, /admin/who-does-what | refused | /no-access, as expected |
| exactly `view_translations` | /residents | item claims nothing else | page shell opens with 0 rows: contradicts the item, recorded in the decision file |

- [x] Every login above tested — driven headless Chrome, `dev-signin.mjs --cards view_translations --port 3006`
- [x] A login that should not have access is blocked server-side — /contacts and /admin/who-does-what hit by address went to /no-access

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated — topic added; read as source, not yet opened at /manual
- [ ] Translatable strings — n/a: the manual is English only
- [ ] Mobile viewport — n/a: text-only topic
- [ ] Browser console clean — n/a: no UI change
- [ ] Network clean — n/a: no UI change

## 6. Regression

- [x] The pages nearest the change still work — /management/translations and /management loaded in the driven check
- [ ] Any shared file touched checked from a second page — n/a: en.ts gains one topic, and the build and tests in the gates read it
- [x] Nothing merged from `main` during `sync` was broken by this branch — sync brought nothing

## 7. Documentation

- [ ] Backlog item ticked — n/a: deliberately left open for the multi-language half; reworded on the backlog branch
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [x] `README.md` still accurate
- [ ] **Release notes.** n/a: the topic is only in the manual for Admin, and nothing on any screen changed
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned** — the reach of the login was driven, not inferred

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no dates
- [ ] **Boundary or banding change** — n/a: none
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — n/a: gates output pasted unedited above
- [ ] Public pages re-checked — n/a: public site untouched
- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var — n/a: none
- [ ] Migration and code ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
- [ ] Rollback position stated — n/a: a manual topic reverts with the code

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | /residents page shell opens for a login holding only view_translations, with 0 rows | deferred to backlog: for the planner to file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-04

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty

Manual verification by: n/a: documentation only, nothing on a screen changed

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: nothing to deploy beyond the normal release

Result: pass

Release manager acknowledgement: n/a: not yet released
