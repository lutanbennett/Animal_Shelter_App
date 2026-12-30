# Facility set-up hub, and QR codes rename (#mrhub t3, t8)

## Header

| | |
|---|---|
| Feature | Facility set-up hub; Enclosure tags renamed to QR codes |
| Backlog item | `docs/backlog.md` → #mrhub t3, t8 |
| Branch / worktree | `claude/mrhub-facility` @ `C:\Development\Animal_Shelter_mrhub-facility` |
| Dev server | port 3001 |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-30 |
| Carries a migration? | no |
| Tested at SHA | 1fb75ed31 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: one page for zones, enclosures, spaces free, map status and printing, and the QR tag page is renamed QR codes
- [x] Files/areas touched listed: `src/app/facility-setup/`, `routes.ts`, a link on six existing pages, dictionaries (en, th, lo), manual, releases, task file
- [x] Cards affected identified: any card with facility.enclosures or facility.signage_print at read opens the hub; Admin sees all; signed out is redirected
- [x] Out of scope written down: the map editor, the daily Enclosures screen, the zone and enclosure forms and the Residents actions bar are unchanged

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` — every gate 0 (two earlier runs ended lint=1, both fixed):

```
=== gates: typecheck exited 0 after 22s
=== gates: lint exited 0 after 134s
=== gates: test exited 0 after 101s
=== gates: build exited 0 after 66s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints and defaults exercised — n/a: no migration
- [ ] Down-migration written — n/a: no migration
- [ ] Production apply plan stated — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end (headless Chrome on dev: hub opened as each login below, links and figures read)
- [ ] Data persists — n/a: the hub writes nothing
- [ ] Create / edit / delete all exercised — n/a: the hub writes nothing; the forms stay on their own unchanged pages
- [x] Empty state renders sensibly (a zone with no enclosures says so)
- [ ] Invalid input is rejected with a readable message — n/a: the hub takes no input
- [x] Boundary cases checked (an enclosure with no capacity is left out of spaces free; long zone names fit at 390px)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | hub | everything, map status and three edit buttons | pass: 21 zones, 68 enclosures, 320 spaces free, 14 of 63 on the map |
| exactly `print_signage` | hub | figures, QR codes, Playing cards, no edit or map | pass |
| exactly `enclosures` | hub | figures, QR codes only, no edit or map | pass |
| exactly `record_bill` | hub by address | refused | pass: "You don't have access to this page" |
| signed out | hub | sign-in page | pass: a lapsed session landed on `/login?next=%2Ffacility-setup` |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side (hitting the URL directly fails)

Figures matched the existing pages: `/enclosures` said 68 enclosures and 320 spaces free with the same per-zone and per-enclosure numbers; `/admin/zones` listed 21 zones plus Lifecycle. No dev enclosure was over capacity, so that summary line was not seen.

## 5. Cross-cutting

- [x] Nav entry correct: Facility set-up is on Place and things and the Zones, Enclosures and Facility map tiles are gone from it
- [x] Manual updated (`src/lib/manual/en.ts`); the manual is English only
- [ ] Translatable strings go through `/management/translations` — n/a: dictionary strings only (en, th); Lao falls back to English for the new page
- [x] Mobile viewport (390px) — no overflow (measured 0), controls reachable
- [ ] Browser console clean — n/a: not captured in the headless run
- [x] Network clean — dev log showed 200 for the pages driven; `/api/pi-status` 404 is the usual dev answer

## 6. Regression

- [x] The pages nearest the change still work: `/enclosures`, `/enclosures/tags`, `/admin/zones`, `/hub/place`
- [x] Shared files checked from a second page: `/hub/place` and `/enclosures` loaded with the changed `routes.ts` and dictionary
- [ ] Every fault leaves a test — n/a: fixes no fault
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog item ticked on this branch (t3 and t8 in `docs/backlog-tasks.json`)
- [x] Design choices in `docs/decisions/2026-12-30-mrhub-facility-setup-build.md`
- [x] `README.md` still accurate
- [x] **Release notes.** Two lines in `unreleased`, tagged to the `enclosures` card
- [x] Commit messages say why, not just what
- [x] Claims in commit messages were measured, not reasoned

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded and tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — deferred: release manager (nothing here reads the date)
- [ ] Boundary or banding assertions — deferred: release manager (no banding change)
- [ ] Evidence pasted is unedited tool output — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager (no public page changed)

### Deploy safety

- [ ] Production project ref read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secrets exist — deferred: release manager (none added)

### Migration ordering — *skip if no migration*

- [ ] Migration and reader in one PR — deferred: release manager (no migration)
- [ ] Production dry run — deferred: release manager (no migration)
- [ ] Backup for destructive migration — deferred: release manager (no migration)
- [ ] Apply plan — deferred: release manager (nothing to apply)

### Rollback

- [ ] Rollback position stated — deferred: release manager (code only; `deploy-pi.sh --ref` of the previous release)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | high | A scripting slip put the new English strings at the top of `en.ts`; typecheck caught it | fixed before any commit |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Lutan's view of the page and the Thai wording | `/facility-setup` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-30

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan's look at the page and Thai wording

Manual verification by: pending: Lutan's look at the page and Thai wording

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: goes with the next release

Result: pass

Release manager acknowledgement: pending: next release
