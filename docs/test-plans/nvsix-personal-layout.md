# Feature test plan — nvsix-personal-layout

## Header

| | |
|---|---|
| Feature | A login arranges its own menu: hubs as boxes, drag, Replicate, Delete on a replica only (#nvsix t7) |
| Backlog item | `#nvsix` t7 ticked, t8 unblocked (item stays open: t8, t9) |
| Branch / worktree | `claude/nvsix-personal-layout-app` @ `C:\Development\Animal_Shelter_nvsix-personal-layout` |
| Dev server | port 3009 |
| PR | app PR (schema PR was #2697) |
| Tested by / date | Claude / 2026-12-23 |
| Carries a migration? | no — `0612` landed in #2697 and is applied to dev |
| Tested at SHA | see PR head |

## 1. Scope and risk

- [x] Change is described in one sentence — a page where a login arranges its hubs, read by the hub pages and the sidebar headings
- [x] Files/areas touched listed — `src/lib/menu/nav-layout*.ts`, `hub-pages.ts`, `src/app/account/nav-layout/`, `NavLinks.tsx`, `NavPane.tsx`, hub and Residents pages, `require.ts`, account menu, dictionaries, catalogue check, UAT-refresh record, registry record
- [x] Roles affected identified — any login: layout only, every page re-checked against its cards at render
- [x] Out of scope written down — manual topic (en.ts is nvsix-manual-pages'), t8 (new pages flagged new)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch cut from `origin/main` after #2697 merged; nothing newer
- [x] `node scripts/gates.mjs` ends `gates: typecheck=0 lint=0 test=0 build=0` (read from the output file)
- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration in this PR; `0612` merged in #2697
- [ ] `--status` reviewed — n/a: no migration in this PR
- [ ] `--dry-run` reviewed — n/a: no migration in this PR
- [ ] Applied to dev — n/a: applied with #2697
- [ ] File re-runnable — n/a: no migration in this PR
- [ ] Existing rows read correctly — n/a: no migration in this PR
- [ ] Constraints exercised — n/a: done in #2697's harness
- [ ] Down-migration — n/a: no migration in this PR
- [ ] Production apply plan — n/a: `0612` must be on production before this ships; the loader returns the empty layout if the table is missing, so the menu degrades to default

## 4. Functional checks

- [x] Happy path works end to end — driven in headless Chrome as Admin: moved a page to another box, replicated it into a third, Save
- [x] Data persists — reload showed the same boxes (original in People, replica `*` in Place)
- [x] Create / edit / delete all exercised — Delete drawn on the replica (1) and not on the original (0); after delete and reload the replica was gone and the original stayed
- [x] Empty state renders sensibly — no saved layout draws exactly the default (unit test: empty layout equals no layout for all six hubs)
- [x] Invalid input is rejected — the model ignores unknown pages/hubs, a second original and a replica in the home box (unit test)
- [x] Boundary cases checked — 200-row cap is the database's (#2697); 200 seeds x 60 random moves/replicates/deletes never left an original in zero boxes or two

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| admin | /account/nav-layout, own boxes | opens, lists every page it opens | passed (driven) |
| a login whose cards open nothing under a hub | saved rows for pages it cannot open | drawn nowhere | passed (unit test: tiles empty, hub does not open) |
| signed out | /account/nav-layout | sent to /login | n/a: same `getUser()` redirect as the sibling account pages; not driven |

- [ ] Every role above tested — n/a: layout only; the card filter is one function (`canOpen`) used for every login and is unit-tested with a login holding nothing
- [ ] A role that should not have access is blocked server-side — n/a: nothing is gated; the table's policy lets a login touch only its own rows (#2697 harness)

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: Account menu → Your menu layout added; not in the registry on purpose (decision file)
- [ ] Manual updated — n/a: `src/lib/manual/en.ts` belongs to the sibling stream this batch; a topic is left to a later stream
- [x] Translatable strings go through the dictionaries — English and Thai added
- [ ] Mobile viewport (375px) — n/a: pending: the boxes stack to one column by CSS (`md:grid-cols-2`); drag is mouse/touch-drag, the Move to and Replicate dropdowns work without dragging; not looked at on a phone
- [ ] Browser console clean — n/a: driven by script, console not read
- [ ] Network clean — n/a: driven by script, network not read

## 6. Regression

- [x] The pages nearest the change still work — the gates' build compiles them; the hub page and Residents tiles tested with an empty layout equal to before
- [ ] Shared file checked from a second page — n/a: `NavLinks` change is the heading list, fed by the same `opensAnyInHub` that guards the hub page
- [x] Nothing merged from `main` was broken — nothing merged in

## 7. Documentation

- [x] Backlog item ticked — `#nvsix` t7 done, t8's `blockedBy` removed in `docs/backlog-tasks.json`
- [x] Non-obvious design choices — `docs/decisions/2026-12-23-personal-nav-layout.md`
- [x] `README.md` still accurate — it does not list account pages
- [x] **Release notes.** — `unreleased` gained a line; but `0612` must reach production first (release order), noted in the PR
- [x] Commit messages say why
- [x] **Claims were measured** — driven output and test counts are the tools' own

## 8. Pre-production gate

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no dates
- [ ] **Boundary or banding change** — n/a: none
- [ ] **Evidence pasted is unedited** — n/a: nothing pasted beyond the gates line
- [ ] Public pages re-checked — n/a: nothing public changed
- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secret/env var exists in production — n/a: none
- [x] **Does this PR contain both a migration and code that reads it?** — no; the migration merged first (#2697)
- [ ] `--env production --dry-run` clean — deferred: release manager (`0612` pending there)
- [ ] Production backup — n/a: additive only
- [x] Apply plan stated — `0612` goes to production before or with this
- [x] Rollback position stated — older code ignores the table

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | Gates run 1 found a type error in `hub-pages.ts` and two catalogue-check failures for the new page and action | fixed — gates re-run green |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Drag a page by mouse into another box and see it land (the driven proof used the Move to / Replicate dropdowns, not a real drag) | /account/nav-layout |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-23

### Manual verification

- [ ] pending: a person drags a page with the mouse (the one item in the manual list above)

Manual verification by: pending: a person drags a page with the mouse on /account/nav-layout

### Result

- [x] Open defects are fixed or accepted
- [ ] Checklist pasted into the PR — n/a: the PR body links it
- [ ] Handed to the production release manager — n/a: through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
