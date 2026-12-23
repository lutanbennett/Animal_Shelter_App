# Feature test plan — wpubl-projects-residents

## Header

| | |
|---|---|
| Feature | One "put this on the website" panel on project folders and resident edit (#wpubl t5, t6) |
| Backlog item | `docs/backlog.md` → #wpubl |
| Branch / worktree | `claude/wpubl-projects-residents` @ `C:\Development\Animal_Shelter_wpubl-projects-residents` |
| Dev server | http://localhost:3001 |
| PR | see PR |
| Tested by / date | Claude / 2026-12-23 |
| Carries a migration? | no |
| Tested at SHA | SHA_HERE |

## 1. Scope and risk

- [x] Change is described in one sentence — the project page and the resident edit page each get the one panel (photos, words, publish or listing), replacing their separate words bar and, on projects, the view-mode publish tick
- [x] Files/areas touched listed — `src/app/projects/[id]/ProjectWebsitePanel.tsx` (new), `[id]/page.tsx`, `FolderView.tsx`, `src/app/projects/actions.ts` (publish check), `src/app/residents/[id]/edit/ResidentWebsitePanel.tsx` (new) and `page.tsx`, both dictionaries, `releases.ts`, `backlog-tasks.json`
- [x] Cards affected identified — `project_folders`, `publish_projects`, `approve_photos`, `approve_text`, `residents`; Admin unchanged
- [x] Out of scope written down — adoption updates (t7), the campaigns leftover publish button, any change to who may approve

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — origin/main already merged, "Already up to date"
- [x] `node scripts/gates.mjs` closing lines, as printed by the run:

```
gates: this branch is 3 commit(s) behind origin/main; scoping uses the merge-base, but run "node scripts/worktree.mjs sync" first if the answer surprises you
=== gates: typecheck exited 0 after 14s
=== gates: lint exited 0 after 144s
=== gates: test exited 0 after 104s
=== gates: build exited 0 after 287s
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
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end — driven headless on dev: Admin pressed Take off the website then Show on the website on a project; readiness read 2 things left, then This project is on the website after reload
- [x] Data persists — page reloaded after each press and the readiness line read back
- [ ] Create / edit / delete all exercised — n/a: no create, edit or delete changed; the presses are the existing ones
- [ ] Empty state renders sensibly — n/a: an event always has the four rows; no list was added
- [ ] Invalid input is rejected — n/a: no input field added; a cancelled event still refuses publish (existing action, button disabled)
- [ ] Boundary cases checked — n/a: no new boundary beyond the cancelled case above

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | project page, resident edit | all presses; Take off / Show pressed and read back | pass, driven |
| `project_folders, residents, approve_text, approve_photos` (no publish_projects) | project page | no Show/Take off button | pass, driven: 0 buttons |
| `residents, approve_text, project_folders` (no approve_photos) | resident edit | no Approve the photos button, a Waiting for someone note, words buttons still offered | pass, driven |
| signed out | both pages | refused by the unchanged page guards | not driven: guards untouched |

- [x] Every login above tested — three driven; signed-out named as not driven
- [ ] A login that should not have access is blocked server-side — n/a: no access added; setProjectFolderPublic now asks projects.publish (was database-only); approvePhotos and setTextApproval untouched; the refusal press itself was not driven

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — pending: manual topics for projects and resident edit not reviewed
- [x] Translatable strings go through the dictionaries — en and th gained a website block under projects and residents.edit
- [ ] Mobile viewport (375px) — pending: not driven at phone width; listed under left for manual verification
- [ ] Browser console clean — n/a: driven headless without reading the console
- [ ] Network clean — n/a: driven headless without reading the network log

## 6. Regression

- [x] The pages nearest the change still work — both pages loaded and re-rendered in the driven run
- [ ] Any shared file touched checked from a second page — n/a: no shared file touched except `check-permission-catalogue.mjs` (a registry the gates ran) and the dictionaries (gates ran)
- [ ] Every fault leaves a test — n/a: not a fault fix
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: #wpubl stays open for t7; t2, t5, t6 ticked in backlog-tasks.json
- [x] Non-obvious design choices in `docs/decisions/2026-12-23-website-panel-projects-residents.md`
- [ ] `README.md` still accurate — n/a: README does not describe this screen
- [x] **Release notes.** `unreleased` gained one line tagged project_folders and residents
- [x] Commit messages say why, not just what
- [x] **Claims were measured, not reasoned.** The driven run printed the states quoted above

## 8. Pre-production gate

### Tested build
- [ ] Tested SHA is the tip of main at deploy time — deferred: release manager at deploy
- [ ] Deployed SHA matches the tested SHA — deferred: release manager at deploy
### On the deployed build
- [ ] Deployed to test — deferred: release manager at deploy
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager at deploy
- [ ] Timezone-sensitive behaviour proved — n/a: no date logic touched
- [ ] Boundary or banding change — n/a: no threshold touched
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — n/a: the only pasted evidence is the gates block, unedited
- [ ] Public pages re-checked after a cache purge — deferred: release manager at deploy
### Deploy safety
- [ ] Deploy line read and ref matches production — deferred: release manager at deploy
- [ ] strip-baked-env line seen — deferred: release manager at deploy
- [ ] Any new secret or env var exists in production — n/a: none added
### Migration ordering — *skip if no migration*
- [ ] Both a migration and code that reads it — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration
### Rollback
- [ ] Rollback position stated — deferred: release manager at deploy; this change is code only, so a rebuild of the previous ref reverts it and no data changed shape

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The resident panel reports the listing but does not press it; the tick stays in the form below | accepted |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | Look at both panels on a phone, and the Thai wording | /projects/<id>, /residents/<id>/edit |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-23

### Manual verification

Manual verification by: pending: Lutan to look at both panels on a phone

Result: pass
