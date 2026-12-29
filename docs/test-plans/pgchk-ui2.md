# Feature test plan

## Header

| | |
|---|---|
| Feature | Page check with Lutan: Settings, Assistant, Home, a role's home (#pgchk t125) |
| Backlog item | `docs/backlog.md` → pgchk |
| Branch / worktree | `claude/pgchk-ui2` @ `C:\Development\Animal_Shelter_pgchk-ui2` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | no |
| Tested at SHA | b2b583f59 |

## 1. Scope and risk

- [x] One sentence: built what Lutan agreed, page by page, for Settings, the Assistant, Home and a role's home
- [x] Areas: `src/app/{admin,assistant,home}`, `src/components` (tiles, assistant, home switch), dictionaries (en, th, lo), `routes.ts` (Settings groups and icons), release notes
- [x] Cards affected: none change what they grant. The new "See all enclosures" link asks `facility.enclosures` at read. Admin only: Admin home and role home. Signed-out public unaffected
- [x] Out of scope: the other page checks, timings re-run, anything needing a migration

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` already up to date
- [x] `node scripts/gates.mjs` ends with exit 0 on all four:

```
=== gates: build exited 0 after 206s

gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: phone accordion closed then opens; tile spinner seen; Suggestions popup opens, Escape closes it and leaves the panel; a picked example fills the box and answers "0 of 11 used"; the role drop-down changes page and banner
- [ ] Data persists — n/a: nothing is saved by any change
- [ ] Create / edit / delete — n/a: no write path changed
- [ ] Empty state — n/a: no list added
- [ ] Invalid input — n/a: no input added
- [ ] Boundary cases — n/a: no values or dates added

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /admin, /assistant, /home, /home/management | all | as expected |
| exactly `assistant` | /assistant only; /admin and /home/management refused | refused | as expected |
| exactly `edit_reference_types` | /admin (its own tiles); assistant says it can't be used; /home/management refused | refused | as expected |
| signed out | none of these | sign-in | not re-run: no route or guard changed |

- [x] Every signed-in login above tested by a driven browser
- [x] A login without access is refused on the URL itself

## 5. Cross-cutting

- [ ] Nav entry — n/a: no menu entry changed
- [ ] Manual updated — n/a: the manual does not describe the example list, the headings or the role chips that changed
- [x] Strings are in the dictionaries (en, th, lo); the unit tests that compare them pass
- [x] 375, 768 and 1440 (English): no sideways scroll (`check-phone-width.mjs`)
- [x] Console: only the dev-only `/api/pi-status` 404; two 500s seen on the first compile run did not recur on the second
- [x] Network: as above

## 6. Regression

- [x] Home, Settings, Assistant and a role home loaded and pressed
- [x] Shared tile components: Settings and both homes loaded; the Management hub not loaded, its tiles gain only the spinner
- [ ] Every fault leaves a test — n/a: no fault fixed, these are agreed UI changes; the assistant examples test was updated
- [x] Nothing from `main` broken: already up to date

## 7. Documentation

- [x] Task t125 ticked in `docs/backlog-tasks.json`
- [x] Decision file `docs/decisions/2026-12-29-pgchk-ui2-build-choices.md`
- [x] `README.md` still accurate
- [x] **Release notes.** Two lines in `unreleased`
- [x] Commit messages say why
- [x] Claims were measured: timings are said not to be re-taken

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — deferred: release manager (nothing here reads a date)
- [ ] Boundary or banding change — deferred: release manager (none)
- [ ] Evidence is unedited tool output — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager (none changed)
- [ ] Production ref read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets — deferred: release manager (none)
- [ ] Migration ordering — deferred: release manager (no migration)
- [ ] Production dry run — deferred: release manager (no migration)
- [ ] Backup before destructive migration — deferred: release manager (no migration)
- [ ] Apply plan — deferred: release manager (no migration)
- [ ] Rollback position: redeploy the previous SHA on the Pi; no schema — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | none open | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The built changes look as Lutan meant; the Thai and Lao wording reads well | Settings, Assistant, Home, a role's home, on the test site |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-29

### Manual verification

- [ ] The manual list is checked by a person — pending: Lutan has not yet seen the built pages

Manual verification by: pending: Lutan's look at the built pages

### Result

- [x] Open defects are fixed or accepted
- [ ] Checklist pasted into the PR — n/a: the PR links this file
- [ ] Handed to the production release manager — pending: next release

Result: pass

Release manager acknowledgement: pending: release time
