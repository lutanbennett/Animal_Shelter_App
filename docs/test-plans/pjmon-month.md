# Feature test plan

## Header

| | |
|---|---|
| Feature | A project's date can be just a month and year (#pjmon t1) |
| Backlog item | `docs/backlog.md` → `#pjmon` t1 |
| Branch / worktree | `claude/pjmon-month` @ `C:\Development\Animal_Shelter_pjmon-month` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3002` |
| PR | see GitHub |
| Tested by / date | Claude, 2026-12-29 |
| Carries a migration? | yes (0663) |
| Tested at SHA | a5abb7841 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: a project date can be a month and year, and project folder names start with YYYY-MM in Drive, Files and Projects
- [x] Files/areas touched: `src/app/projects/`, `src/app/our-work/`, `src/app/admin/website/`, `src/lib/projects/`, `src/lib/google/drive-names.ts`, `src/lib/format.ts`, migration 0663
- [x] Cards affected: project_folders (the form), publish_projects and the signed-out public (dates shown); no card gains access
- [x] Out of scope: dating and renaming the three real projects (#pjmon t2)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged; one conflict in `src/lib/releases.ts`, both notes kept
- [x] `node scripts/gates.mjs` ends with every gate 0

```
=== gates: typecheck exited 0 after 75s
=== gates: lint exited 0 after 188s
=== gates: test exited 0 after 110s
=== gates: build exited 0 after 180s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** and recorded in `schema_migrations`
- [x] File is re-runnable
- [x] Existing rows still read correctly (dev's dated folder shows as `2026-12 …` on the Files page)
- [x] Constraints exercised in a `begin … rollback` block: no existing row was marked month; a month with a day other than 1, a month with no date and the value `year` are refused; a month on the 1st is accepted
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: additive column with a default, views only gain a column
- [x] Production apply plan: `0663_project_date_precision.sql` to production before the deploy that carries this code

## 4. Functional checks

- [x] Happy path: created a month-only project (October 2022), changed it to November, published it (driven headless Chrome)
- [x] Data persists: row read back as `2022-11-01`, `month`; reload shows the same
- [ ] Create / edit / delete all exercised — n/a: delete is unchanged; create and edit were driven
- [ ] Empty state renders sensibly — n/a: no new list
- [x] Invalid input: month and year are required fields and the action refuses a missing or out-of-range value (the database check was exercised too)
- [x] Boundary: a saved month is never offered back as the 1st (unticking leaves the day box empty)

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| exactly `project_folders`, `publish_projects`, `approve_text`, `browse_files`, `add_project_photos` | Projects, Files, Our work | create, edit, publish, upload | pass |
| signed out | Our work story | month shown, no day; `/projects` redirects to sign-in | pass (`<time dateTime="2022-09">Sep 2022</time>`, 307 to `/login`) |

- [ ] Every login above tested — n/a: access is unchanged; the form and actions ask the same activities as before
- [ ] A login that should not have access is blocked server-side — n/a: no page, action or policy changed who it allows

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated (`src/lib/manual/en.ts`)
- [ ] Translatable strings checked at `/management/translations` — n/a: three fixed interface strings added in en, th and lo dictionaries, no translatable content
- [ ] Mobile viewport (375px) — pending: a look at the two date fields on a phone
- [ ] Browser console clean — n/a: proof was driven headless; the form and pages loaded and saved
- [ ] Network clean — n/a: same reason

## 6. Regression

- [x] Nearest pages: Projects root and folder, Files > Projects, Our work list and story
- [x] Shared files (`format.ts`, `releases.ts`): additions only; Our work loaded after
- [ ] **Every fault leaves a test.** — n/a: a new ability, not a fault; `drive-names.test.mjs` covers the name form
- [x] Nothing merged from `main` during `sync` was broken (gates above)

## 7. Documentation

- [x] Backlog task ticked in `docs/backlog-tasks.json`
- [x] Decision file `docs/decisions/2026-12-29-project-date-month.md`
- [x] `README.md` still accurate
- [x] **Release notes.** A line is in `unreleased`, tagged `project_folders`
- [x] Commit messages say why
- [x] Claims were measured: Drive folder name read from Drive before and after a change of month (`2022-11 …` → `2022-09 …`)

## 8. Pre-production gate

- [ ] Tested SHA recorded and tip of main — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test.lannacare.org — deferred: release manager
- [ ] Timezone-sensitive behaviour — n/a: calendar dates only, read as date strings
- [ ] Boundary assertions both edges — n/a: no banding
- [ ] Evidence is unedited tool output — deferred: release manager
- [ ] Public pages re-checked after purge — deferred: release manager
- [ ] Production project ref read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] New secrets — n/a: none
- [x] Migration and its readers are both in this PR: apply 0663 to production before the deploy
- [ ] Production dry-run — deferred: release manager
- [ ] Backup for destructive migration — n/a: additive
- [x] Apply plan stated above
- [x] Rollback: deploy the previous SHA; the column and views can stay (old code ignores them). Drive folders renamed by an edit keep their new names

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The "month and year only" tick on a phone, and the Thai wording | Projects, New folder |

## Sign-off

### Automated and scripted checks

- [x] Everything verifiable without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude (Sonnet 5.6)  Date: 2026-12-29

### Manual verification

- [ ] The manual list above is empty, or every item was checked by a person — pending: the phone look

Manual verification by: pending: phone layout and Thai wording

### Result

- [x] Open defects are fixed or accepted above
- [ ] Checklist pasted into the PR — n/a: the plan is in the PR's files
- [ ] Handed to the production release manager — n/a: the release reads it from main

Result: pass
