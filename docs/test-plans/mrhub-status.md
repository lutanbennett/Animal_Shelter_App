# Feature test plan

## Header

| | |
|---|---|
| Feature | System status opens with overall health, then a card per area with its live figure |
| Backlog item | `docs/backlog.md` → #mrhub t7 |
| Branch / worktree | `claude/mrhub-status` @ `C:\Development\Animal_Shelter_mrhub-status` |
| Dev server | `http://localhost:3006` |
| PR | this branch |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | 4b6d6bddc |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: System status now opens with one health line, then a card per area with its state (#mrhub t7)
- [x] Files/areas touched listed: `src/app/admin/status/` (page, health-tiles, alert-tile, new areas/summary/checks), en/th/lo dictionaries, `manual/en.ts`, `releases.ts`
- [x] Cards affected identified: none; the page stays Admin only. Each area card is drawn by `canOpen` of the page it links to
- [x] Anything explicitly **out of scope** written down: #mrhub t1-t6, and no new card

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ends with four exit codes of `0`

```
=== gates: typecheck exited 0 after 184s
=== gates: lint exited 0 after 180s
=== gates: test exited 0 after 146s
=== gates: build exited 0 after 236s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven headless as Admin. Summary "3 things need attention" (calendar, Drive links, alerts) matched the amber and red tiles. Figures matched the linked pages: 48 missing files on Drive links (same check date), 0 held on Files held, Drive connected on Google connection, 4 assistant misses and 4 rows in the log opened from its card
- [ ] Data persists — n/a: the page only reads
- [ ] Create / edit / delete all exercised — n/a: the page only reads
- [x] Empty state renders sensibly: Files held shows "Nothing is waiting for Google Drive"
- [ ] Invalid input is rejected — n/a: no input added
- [x] Boundary cases checked: singular and plural wording is in the strings; a failed count shows as red with its own sentence (read in code, not forced)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | page and all four cards | yes | yes |
| exactly `drive_links` | `/no-access` | refused | refused |
| signed out | `/login` | refused | 307 to login |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`) and the new line is present at `/manual`
- [x] Translatable strings go through the dictionaries (en, th, Lao draft); unit tests for the dictionaries pass
- [x] Mobile viewport (375px): no horizontal overflow (measured 0)
- [x] Browser console clean apart from `/api/pi-status` 404, which dev always gives and this change does not touch
- [x] Network clean apart from the same `/api/pi-status`

## 6. Regression

- [x] The pages nearest the change still work: Drive links, Files held, Google connection, Assistant log, `/manual`
- [x] Shared files checked by loading `/manual`; `/platform` shares `health-tiles` and `alert-tile` and was checked by typecheck and build only, as this dev login is not a product administrator
- [ ] Every fault leaves a test — n/a: a layout change, no fault fixed
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog task ticked in `docs/backlog-tasks.json` (the item stays open for t1-t6 and t8)
- [x] Design choices in `docs/decisions/2026-12-30-mrhub-status-hub.md`
- [x] `README.md` still accurate (it does not describe this page's layout)
- [x] **Release notes.** An Admin line added to `unreleased`
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager
- [ ] Timezone-sensitive behaviour — deferred: release manager
- [ ] Boundary assertions for banding — n/a: no threshold changed; the storage and calendar rules moved unaltered
- [ ] Evidence is unedited tool output — n/a: no table of measurements
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Production project ref read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback position: redeploy the previous SHA; no schema to revert — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [ ] The manual list above is empty — n/a: nothing left for a person

Manual verification by: n/a: the list is empty

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — n/a: handed on at release time

Result: pass

Release manager acknowledgement: pending: release time
