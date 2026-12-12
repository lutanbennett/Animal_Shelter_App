# Test plan: epic progress and epic priority list on the backlog page

## Header

| | |
|---|---|
| Feature | Backlog page: tasks done per epic, epics as the priority list |
| Backlog item | `docs/backlog.md` → `#epcpt` |
| Branch / worktree | `claude/epic-progress` @ `C:\Development\Animal_Shelter_epic-progress` |
| Dev server | not used: the page is a static file written by a script |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-12 |
| Carries a migration? | no |
| Tested at SHA | e3cc86983 |

## 1. Scope and risk

- [x] Change is described in one sentence: each epic on the backlog page shows tasks done out of all tasks on its open items, and the epics are listed at the top in priority order in place of the story ranking panel
- [x] Files/areas touched: `scripts/gen-backlog.mjs`, `scripts/lib/backlog-page/` (panel removed), README, a comment and message in `scripts/check-backlog-ids.mjs`, backlog data, a decision file
- [ ] Cards affected identified — n/a: no app code, no cards
- [x] Out of scope: how items are counted, `## Completed` rendering, publishing the artifact (the planner's), the `plan-day` skill (`#plnep`)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with four zero exit codes

```
=== gates: typecheck exited 0 after 92s
=== gates: lint exited 0 after 237s
=== gates: test exited 0 after 96s
=== gates: build exited 0 after 327s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path: generator run on the real file; 12 epic headings and the top list show the figures
- [ ] Data persists — n/a: a generated static page holds no data
- [ ] Create / edit / delete — n/a: nothing is editable
- [x] Empty state: an epic with no tasks on open items shows only its open count (read in the code; no epic is empty today)
- [ ] Invalid input — n/a: no input
- [x] Boundary cases: phone (375px) and 900px, no overflow

### Role access matrix

- [ ] Every login tested — n/a: not part of the app, no logins
- [ ] Blocked server-side — n/a: not part of the app

## 5. Cross-cutting

- [ ] Nav entry — n/a: no app nav change
- [ ] Manual updated — n/a: developer page, not in the manual
- [ ] Translations — n/a: developer page, English only
- [x] Mobile viewport (375px): page width 375, no overflow
- [x] Browser console clean: headless Chrome, no page errors
- [ ] Network clean — n/a: a local file, no requests of its own

## 6. Regression

- [x] CLAUDE.md's grep on the generated page: `wfilter`, `data-wstate`, `class="nm"` non-zero, `nm` equals the open count
- [ ] Shared app file checked from a second page — n/a: no app file touched
- [x] Backlog checks (tasks, sections, ids, names, titles) pass after the merge from main

## 7. Documentation

- [x] Backlog item ticked on this branch
- [x] Decision file added
- [x] `README.md` updated
- [ ] **Release notes.** — n/a: the backlog page is a planning tool, not part of the app; no shelter user or Admin sees it
- [x] Commit messages say why
- [x] Claims were measured: hand figures traced through every commit since the epics shipped

## 8. Pre-production gate

- [ ] Deploy checks — n/a: nothing here is deployed

## Defects

None. The hand figure for speed (6 of 16) does not reproduce; see the decision file.

## Sign-off

Automated checks by: Claude  Date: 2026-12-12
Manual verification by: n/a: nothing in the app to look at; the planner publishes and looks at the page

Result: pass
