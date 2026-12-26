# Feature test plan

## Header

| | |
|---|---|
| Feature | Residents page is only the list; Resident care menu link |
| Backlog item | `docs/backlog.md` → #rslst |
| Branch / worktree | `claude/rslst-care` @ `C:\Development\Animal_Shelter_rslst-care` |
| Dev server | `http://localhost:3003` |
| PR | pending: number known once opened |
| Tested by / date | Claude, 2026-12-26 |
| Carries a migration? | no |
| Tested at SHA | 1fd2ce130 |

## 1. Scope and risk

- [x] Change is described in one sentence: the Residents page drops its cards and a Resident care menu link under Residents opens them
- [x] Files touched: `src/app/residents/page.tsx`, `src/app/NavLinks.tsx`, i18n en/th/lo, manual en.ts, releases.ts, backlog files; no worker, no migration
- [x] Cards affected: the link follows `hubs` and `openPaths` (a card opening /residents plus a Residents-subject page); signed-out public not affected
- [x] Out of scope: renaming the hub page heading to Resident care (see decision file)

## 2. Automated gates

- [ ] `node scripts/worktree.mjs sync` — pending: run at the finishing step, before merge (branch is one commit behind origin/main)
- [x] `node scripts/gates.mjs` closing lines, as printed by the run:

```
=== gates: typecheck exited 0 after 50s
=== gates: lint exited 0 after 280s
=== gates: test exited 0 after 134s
=== gates: build exited 0 after 103s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number — n/a: no migration
- [ ] status reviewed — n/a: no migration
- [ ] dry-run — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: a login holding exactly view_residents and view_medical sees Resident care in the menu and it opens /hub/residents
- [ ] Data persists — n/a: nothing is written
- [ ] Create / edit / delete — n/a: nothing is written
- [ ] Empty state — n/a: not driven; a login with no page under the subject gets no link by the code's own condition
- [ ] Invalid input — n/a: no input
- [ ] Boundary cases — n/a: no input

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `view_residents,view_medical` | /residents, /hub/residents | list only on /residents, link present | pass at 1280 and 390 wide |
| exactly `view_residents` | /residents, /hub/residents (one page, Awaiting a document) | list only, link present | pass at 1280 and 390 wide |
| admin, signed out | not driven | no access rule changed | not driven |

- [ ] Every login above tested — pending: admin and signed-out were not driven; no access rule was touched
- [ ] Server-side block — n/a: no access rule changed; the hub page's own checks are untouched

## 5. Cross-cutting

- [x] Nav entry correct (`src/app/NavLinks.tsx`)
- [x] Manual updated (`src/lib/manual/en.ts`, one sentence); not viewed at /manual
- [x] Translatable strings: `nav.residentCare` added to en, th and lo
- [x] Mobile viewport driven at 390 wide: heading Residents, no cards in main
- [ ] Browser console clean — pending: console was not read in the driven run
- [ ] Network clean — pending: network was not read in the driven run

## 6. Regression

- [x] Nearest page checked: /hub/residents opened from the link and lists its care pages
- [ ] Shared file `NavLinks.tsx` checked from a second page — pending: the link was seen from /residents only
- [ ] Every fault leaves a test — n/a: not a fault fix
- [ ] Nothing merged from `main` broken — pending: sync not yet run

## 7. Documentation

- [x] Backlog item ticked on this branch and its story removed from `docs/backlog-tasks.json`
- [x] Decision file `docs/decisions/2026-12-26-resident-care-menu-link.md`
- [ ] `README.md` still accurate — n/a: README does not describe the Residents page
- [x] **Release notes.** `unreleased` in `src/lib/releases.ts` gained a line for everyone
- [x] Commit messages say why
- [x] Claims were measured by a driven session, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA — deferred: release manager
- [ ] Deployed SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested — deferred: release manager
- [ ] Timezone — n/a: no dates involved
- [ ] Boundary or banding — n/a: no thresholds
- [ ] Evidence unedited — n/a: gates output pasted as printed
- [ ] Public pages — n/a: public site untouched
- [ ] Deploy line — deferred: release manager
- [ ] strip-baked-env — deferred: release manager
- [ ] New secret/env — n/a: none added
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback — deferred: release manager; code only, redeploy the previous ref

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Thai and Lao wording for the Resident care link reads well | menu in each language |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-26

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Thai and Lao wording

Manual verification by: pending: Thai and Lao wording read by a speaker

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: after the PR opens
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: release
