# Feature test plan

## Header

| | |
|---|---|
| Feature | Getting started panel on the admin home |
| Backlog item | `docs/backlog.md` → #wlcme t1 |
| Branch / worktree | `claude/wlcme-panel` @ `C:\Development\Animal_Shelter_wlcme-panel` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3007` |
| PR | pending: opened after this commit |
| Tested by / date | Claude, 2026-12-26 |
| Carries a migration? | no |
| Tested at SHA | d5df8d79d |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: Admin's home shows N of M essential steps done, the next step and a link to /admin/setup, until the essential steps are done
- [x] Files touched: src/app/home/AdminHome.tsx, en.ts and th.ts (appHome), src/lib/releases.ts, docs/backlog-tasks.json, decision file
- [x] Cards affected: none; Admin only (outside the card system); the step list already drops steps the login cannot open; signed-out public unaffected
- [x] Out of scope: the welcome video and its script (#wlcme later tasks)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main was merged in at branch creation; no further sync needed before the PR
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`, all 0:

```
=== gates: typecheck exited 0 after 120s
=== gates: lint exited 0 after 414s
=== gates: test exited 0 after 150s
=== gates: build exited 0 after 394s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on main — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly — n/a: no migration
- [ ] Constraints exercised against real rows — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path: driven browser as Admin on dev shelter trial-11 (2 of 5 essential done) showed "2 of 5 essential steps done", "Next: Decide who can do what" linking to /admin/who-does-what, and a link to /admin/setup; Thai cookie showed the Thai text
- [x] Data persists — worked out on each load from the database, nothing stored; reload shows the same
- [ ] Create / edit / delete — n/a: read-only panel
- [x] Empty state: on the main dev shelter all 5 essential steps are done and the panel is not drawn
- [ ] Invalid input — n/a: no input
- [ ] Boundary cases — n/a: only the done count versus the total decides it

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /home | panel shown while essential steps remain | pass |
| exactly one card | /home | not the admin home; panel not drawn | n/a: AdminHome is drawn only for Admin (src/app/home/page.tsx) |
| signed out | /home | sign-in | n/a: unchanged |

- [x] Every login above tested, or n/a with the reason given in its row
- [ ] A login that should not have access is blocked server-side — n/a: the panel is on a page only Admin is sent to; no new action or data route

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual updated — n/a: a dashboard box, no new feature topic
- [x] Translatable strings go through the dictionaries (en, th)
- [ ] Mobile viewport — n/a: a plain bordered section in the existing column
- [x] Browser console clean — no errors seen in the driven run
- [x] Network clean — pages loaded without failure in the driven run

## 6. Regression

- [x] Pages checked: /home (both shelters) and /admin/setup
- [ ] Shared file checked from a second page — n/a: no shared file edited beyond two added dictionary keys
- [ ] Every fault leaves a test — n/a: not a fault fix
- [x] Nothing merged from main during sync was broken by this branch

## 7. Documentation

- [x] Backlog task ticked in docs/backlog-tasks.json (#wlcme t1)
- [x] Design choices recorded in docs/decisions/2026-12-26-getting-started-panel.md
- [x] README.md still accurate
- [x] **Release notes.** Admin sees a new box on Home; `unreleased` has a line for it
- [x] Commit messages say why, not just what
- [x] Claims were measured: the counts and links above are from the driven run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: no dates involved
- [ ] Boundary or banding change — n/a: no threshold
- [x] Evidence pasted is the tool's actual output, unedited
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] Deploy line read — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secret/env var — n/a: none added

### Migration ordering

- [ ] Migration and reading code in one PR — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration

### Rollback

- [ ] Rollback position — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 0 | none | none found | n/a |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Thai wording reads well to a Thai speaker | /home as Admin, Thai |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-26

### Manual verification

- [ ] The manual list above is empty, or every item was checked by a person — pending: Thai wording read

Manual verification by: pending: Thai wording to be read by a Thai speaker

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is committed with the PR
- [ ] Handed to the production release manager — pending: at release

Result: pass

Release manager acknowledgement: pending: at release
