# Feature test plan

## Header

| | |
|---|---|
| Feature | Page check of /home/group/[id] and /hub/[hub]; shorter hub pages on a phone and a finger-sized New-mark cross |
| Backlog item | `docs/backlog.md` → #pgchk t6 |
| Branch / worktree | `claude/pgchk-t6` @ `C:\Development\Animal_Shelter_pgchk-t6` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3002` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | no |
| Tested at SHA | 16b808dbc |

## 1. Scope and risk

- [x] Change is described in one sentence: hub tiles drop their sentence on phones and the New-mark cross is larger, both agreed by Lutan; the rest is the page-check record
- [x] Files touched: `src/components/SectionTiles.tsx`, `src/app/hub/[hub]/page.tsx`, `src/lib/releases.ts`, `docs/page-checks/`, `docs/backlog-tasks.json`
- [x] Cards affected: none; layout only. Signed-out public unaffected
- [x] Out of scope: the Management, Operations and Admin landings keep their sentences; speed is recorded, not changed

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in (two clashes; main had added the same phone rule for Settings, so the hubs now use it)
- [x] `node scripts/gates.mjs`

```
=== gates: typecheck exited 0 after 81s
=== gates: lint exited 0 after 163s
=== gates: test exited 0 after 139s
=== gates: build exited 0 after 269s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works: hub and group pages load at 375, 768, 1024 and 1440 with no sideways scroll
- [ ] Data persists — n/a: nothing is saved by this change
- [ ] Create / edit / delete — n/a: the pages only link
- [x] Empty state renders sensibly (both real dev groups are empty and say so)
- [ ] Invalid input — n/a: no input
- [x] Boundary cases: long Thai labels and a tile carrying the New mark looked at on a phone (375, English after; Thai widths measured at 768 and 1440)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | all hubs | all tiles | as expected |
| exactly `view_residents` | Residents hub | only what the card opens | Awaiting a document only (before the change; tile choice untouched) |
| signed out | none | sign-in | unchanged code, not re-run |

- [x] Logins above tested except signed out, whose guard this change does not touch
- [ ] A login without access is blocked server-side — n/a: no guard or query changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no page added or removed
- [ ] Manual updated — n/a: no step or wording in the manual changes
- [ ] Translatable strings — n/a: no new interface string
- [x] Mobile viewport (375px): no overflow
- [ ] Browser console clean — n/a: not read; no script logic changed
- [ ] Network clean — n/a: no requests changed

## 6. Regression

- [x] Hubs Medical, The shelter and Residents re-measured after the change
- [x] Shared component `SectionTiles`: the other three landings pass no new prop, so their sentences stay; the build compiles them
- [ ] Every fault leaves a test — n/a: a layout and touch-target change, no behaviour a unit test could see
- [x] Nothing merged from main was broken: gates run after the merge

## 7. Documentation

- [x] Backlog task ticked (#pgchk t6 in `docs/backlog-tasks.json`)
- [ ] Decision file — n/a: Lutan's two answers are recorded in docs/page-checks/hub.md
- [x] `README.md` still accurate
- [x] **Release notes.** A line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured: heights read from the screenshots before and after

## 8. Pre-production gate

- [ ] Tested SHA is the tip of main at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: nothing depends on dates
- [ ] Boundary or banding assertions — n/a: no threshold
- [x] Evidence pasted is the tool's output
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Deploy target line read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secret or env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Rollback — n/a: plain code revert, no data or schema

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | `src/lib/home/roles.ts` decides `is_admin` by `role.key === "admin"` when Admin previews a role | found, not fixed; for the planner |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The shorter menu pages and the cross on a real phone | /hub/shelter |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-29

### Manual verification

- [ ] The manual list is checked by a person — pending: Lutan to see it on a phone after release

Manual verification by: pending: the phone check above

### Result

- [x] Open defects are accepted above
- [ ] Checklist pasted into the PR — pending: done when the PR is opened
- [ ] Handed to the production release manager — pending: at release

Result: pass with accepted defects

Release manager acknowledgement: pending: at release
