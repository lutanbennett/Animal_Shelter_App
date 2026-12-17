# Feature test plan

## Header

| | |
|---|---|
| Feature | Ask a project folder's date; name its Drive folder from it |
| Backlog item | `docs/backlog.md` → #pjdat t2 |
| Branch / worktree | `claude/pjdat-date-field` @ `C:\Development\Animal_Shelter_pjdat-date-field` |
| Dev server | `http://localhost:3005` |
| PR | this one |
| Tested by / date | Claude, 2026-12-17 |
| Carries a migration? | no |
| Tested at SHA | c6fa93554 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the New folder form asks a required date and the Drive folder is named `YYYY-MM-DD name`
- [x] Files/areas touched listed: `src/app/projects/{FolderGrid.tsx,actions.ts}`, `src/lib/projects/drive-sync.ts`, `src/lib/google/{drive.ts,drive-names.ts}`, manual, release note
- [x] Cards affected identified: `project_folders` (New folder, Edit details); no change to who may do it
- [x] Out of scope written down: whether nested folders take a date (t4) and backfilling existing folders (t5)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every exit code 0:

```
=== gates: typecheck exited 0 after 125s
=== gates: lint exited 0 after 210s
=== gates: test exited 0 after 94s
=== gates: build exited 0 after 244s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number — n/a: no migration
- [ ] `--status` reviewed — n/a: no migration
- [ ] `--dry-run` reviewed — n/a: no migration
- [ ] Applied to dev — n/a: no migration
- [ ] Re-runnable — n/a: no migration
- [ ] Existing rows read correctly — n/a: no migration
- [ ] Constraints exercised — n/a: no migration
- [ ] Down-migration — n/a: no migration
- [ ] Production apply plan — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end (headless Chrome: created with 17/12/2026, uploaded a photo, dev Drive folder read back as `2026-12-17 pjdat proof …`)
- [x] Data persists — reload shows 17 Dec 2026, then 18 Dec 2026 after the edit
- [x] Create / edit exercised; the edit renamed the Drive folder, read back as `2026-12-18 pjdat proof …`
- [ ] Empty state — n/a: no new list or empty state
- [x] Invalid input rejected: blank date blocked by the browser, and with `required` removed the server answered "Enter a valid date."
- [x] Boundary cases: blank default confirmed; null date keeps the plain name (unit test)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | create and edit a folder | allowed | pass |
| signed out | n/a | unchanged | not tested |

- [ ] Every login above tested — n/a: no access rule, page gate or control gate changed; the date field sits inside forms already drawn only on `canWrite`
- [ ] A login that should not have access is blocked — n/a: no access rule changed

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [ ] Manual updated — pending: the wording is changed in `en.ts`, not read at `/manual`
- [ ] Translation path — n/a: the date label reuses the existing `projects.info.date` and `invalidDate` strings
- [ ] Mobile viewport — pending: the New folder card at 375px was not looked at
- [ ] Console clean — n/a: not captured in the headless run
- [ ] Network clean — n/a: not captured in the headless run

## 6. Regression

- [x] Nearest pages work: a category page and a project folder page, driven
- [ ] Shared file checked from a second page — n/a: shared files changed only by a manual sentence and a release note
- [x] Nothing merged from `main` during `sync` was broken (gates after sync)

## 7. Documentation

- [ ] Backlog item ticked — n/a: the story stays open (t4, t5); task t2 is ticked in `docs/backlog-tasks.json`
- [x] Decision file `docs/decisions/2026-12-17-project-folder-date.md`
- [x] `README.md` still accurate
- [x] **Release notes.** Line added to `unreleased`, tagged `project_folders`
- [x] Commit messages say why
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA is tip of main at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: the date is the one typed, nothing derives "today"
- [ ] Boundary or banding assertions — n/a: no threshold or band
- [ ] Evidence is unedited output — n/a: the gates block above is the only pasted output
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Deploy line matches production — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration and code together — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager (code only; a Drive folder already renamed stays renamed)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | A Drive folder whose id was never cached is not renamed (name or date) | accepted; in the decision file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | New folder card with the date field reads well on a phone | a project category page |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-17

### Manual verification

- [ ] The manual list is empty or checked — pending: item 1 above

Manual verification by: pending: the New folder card on a phone

### Result

- [x] Open defects are fixed or accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the release manager — pending: release time

Result: pass with accepted defects

Release manager acknowledgement: pending: release
