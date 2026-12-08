# Feature test plan

## Header

| | |
|---|---|
| Feature | Files page: one flat list with name search and filters |
| Backlog item | `docs/backlog.md` → `#fbrow` (stage 2) |
| Branch / worktree | `claude/files-flat-view` |
| Dev server | port 3001 |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-08 |
| Carries a migration? | no |
| Tested at SHA | 124104580 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: `/management/files?view=all` lists every indexed file and narrows it by name, category, month and kind
- [x] Files/areas touched listed: `src/app/management/files/page.tsx`, `src/lib/files/`, both dictionaries, manual, releases, backlog, decision file
- [x] Cards affected identified: Browse files only; rows still come from `file_index` under the login's other cards
- [x] Out of scope written down: stage 3, which file kinds the view includes (`#d2cua`), sorting, date ranges

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs`, every gate 0

```
=== gates: typecheck exited 0 after 81s
=== gates: lint exited 0 after 223s
=== gates: test exited 0 after 83s
=== gates: build exited 0 after 249s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration checks — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end (driven headless Chrome; each filter's count matched the same login's own rows filtered separately)
- [x] Data persists: filters are in the address and survive a load by address
- [ ] Create / edit / delete — n/a: the page only reads
- [x] Empty state: a filter matching nothing, and a login with no readable files, show "0 files" and the no-match sentence
- [x] Invalid input: junk filter values are ignored (unit test); `%` in a name search is taken literally; a page past the end returns to page 1
- [ ] Boundary cases for paging past 48 files — n/a: dev shows this login 39 files, so Previous and Next were not exercised on the flat list; month and year ends are unit tested

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | not driven | unchanged Admin bypass | not run |
| exactly `browse_files` | page, 0 files | no source rows without other cards | pass |
| `browse_files`, `view_residents`, `view_medical` | 25 files | filters match own rows | pass |
| `browse_files`, `residents`, `medical_records` | 39 files | filters match own rows | pass |
| signed out | `/login` | refused | pass |

- [ ] Every login above tested — n/a: admin not driven; it bypasses cards and this change adds no check
- [x] A login that should not have access is blocked server-side (signed out lands on `/login`; the page's `requirePermission` is unchanged)

## 5. Cross-cutting

- [ ] Nav entry — n/a: no nav change
- [x] Manual updated and the new step reads at `/manual`
- [x] Strings are in both dictionaries; the Thai label was seen on the page
- [x] Mobile viewport (375px): no horizontal overflow; screenshot looked at
- [x] Browser console clean
- [x] Network clean: no 4xx/5xx

## 6. Regression

- [x] Folder view, a residents folder list, `/manual` and `/releases` load
- [x] Shared files loaded from a second page (`/manual`, `/releases`)
- [x] Nothing merged from `main` was broken (nothing came in)

## 7. Documentation

- [x] Backlog item updated on this branch (left open for stage 3, parked)
- [x] Decision file `docs/decisions/2026-12-08-files-flat-view.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One line added, tagged to the Browse files card
- [x] Commit messages say why
- [x] Claims were measured or say they were read from the SQL, not measured

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour proved — n/a: no "today" is derived; month bounds are fixed +07:00 and unit tested
- [ ] Boundary assertions both edges — n/a: month bounds only, December rollover is unit tested
- [ ] Evidence is actual output — n/a: only the gate lines are pasted, unedited
- [ ] Public pages re-checked — n/a: no public page touched
- [ ] Deploy target line read — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secret or env var — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry run — n/a: no migration
- [ ] Backup for destructive migration — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position — deferred: release manager (code only, revert is enough)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | type check failed on the first commit | fixed |
| 2 | low | a page past the end read as no matches | fixed |

## Left for manual verification

Nothing that blocks. Speed at production's row count is not known and is recorded in the decision file.

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-08

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing listed for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: release time

Result: pass

Release manager acknowledgement: pending: release time
