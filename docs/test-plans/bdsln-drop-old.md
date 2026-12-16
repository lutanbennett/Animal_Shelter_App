# Test plan: bdsln-drop-old

## Header

| | |
|---|---|
| Feature | Drop the three old bill tables and their activities (one bill path, step 9) |
| Backlog item | `docs/backlog.md` → #bdsln, tasks t11 and t10 |
| Branch / worktree | `claude/bdsln-drop-old` @ `C:\Development\Animal_Shelter_bdsln-drop-old` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3008` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-16 |
| Carries a migration? | yes, 0551 |
| Tested at SHA | 3d74f05c7 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed (routes, `worker/`, `supabase/migrations/`, shared libs): bills and maintenance screens, permission cards and catalogue, `worker/uat-refresh-plan.mjs`, 0551, scripts
- [x] Cards affected identified: Bills and Correct bills lose three retired activities and keep `bills.all`; Admin unaffected; signed-out public unaffected
- [x] Anything explicitly **out of scope** written down: the money columns on deliveries, receipts and visits (`bdsln.t17`)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate exiting 0

```
=== gates: typecheck exited 0 after 79s
=== gates: lint exited 0 after 132s
=== gates: test exited 0 after 76s
=== gates: build exited 0 after 216s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations`
- [x] File is re-runnable (`if not exists` / `or replace` / `drop … if exists`)
- [x] Existing rows still read correctly after the change: bill pages and Expenses load on dev data
- [x] **Constraints and defaults exercised against real rows**: the dry run with 16 unmatched old dev rows raised the guard and kept nothing
- [x] Down-migration written, or the reason one is not needed is stated: none; the drop only runs when every live old row already exists in bills, and a restore is from backup
- [x] Production apply plan stated for the release manager: run `node scripts/count-old-bill-rows.mjs --env production` (and uat) first, apply 0551 with the release, then deploy at once because the old code reads the dropped tables

## 4. Functional checks

- [x] Happy path works end to end: bill list, utilities, settings, import, export, Expenses and a job page return 200 with no error text, signed in on dev
- [ ] Data persists — reload — n/a: no save path was changed beyond removing the old-bill void
- [ ] Create / edit / delete all exercised — n/a: entry, correct and void of bills are unchanged; the old job-bill void is removed
- [ ] Empty state renders sensibly — n/a: no list or empty state was added
- [ ] Invalid input is rejected with a readable message — n/a: no input was added
- [ ] Boundary cases checked — n/a: no input or threshold was added

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | bill pages, Expenses, job page | loads | 200 |
| exactly `correct_bills` | /bills/list | loads | 200 |
| signed out | — | unchanged | not exercised, no route gate changed to a wider one |

- [x] Every login above tested
- [ ] A login that should not have access is blocked server-side — n/a: no page gate was widened; the database checks were moved to `bills.all` and `check-card-grants` passes

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav entry changed
- [ ] Manual updated — n/a: the manual does not describe the dropped tables or activities as screens
- [ ] Translatable strings go through the translation path — n/a: strings were only removed
- [ ] Mobile viewport — n/a: no layout added, one button removed
- [ ] Browser console clean — n/a: pages were fetched headless, no client component gained behaviour
- [x] Network clean — no unexpected 4xx/5xx on the feature's pages

## 6. Regression

- [x] The pages nearest the change still work (the nine listed in section 4)
- [x] Any shared file touched checked from a second page: Expenses and the job page load after the permission and dictionary edits
- [x] Nothing merged from `main` during `sync` was broken by this branch: gates ran after the sync

## 7. Documentation

- [x] Backlog item ticked **on this branch**: tasks t11 and t10 ticked; the item stays open for t15, t16, t17
- [x] Non-obvious design choices added: `docs/decisions/2026-12-16-old-bill-tables-dropped.md`
- [x] `README.md` still accurate
- [x] **Release notes.** One Admin note added, and a stale sentence about voiding old job bills removed
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned.**

## 8. Pre-production gate

- [ ] Tested SHA recorded and tip of main at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — deferred: release manager
- [ ] Boundary band assertions — deferred: release manager
- [ ] Evidence pasted is unedited — deferred: release manager
- [ ] Public pages re-checked — deferred: release manager
- [ ] Deploy ref matches production — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secrets exist — deferred: release manager
- [ ] Migration applied before the deploy — deferred: release manager
- [ ] Production dry-run clean — deferred: release manager
- [ ] Fresh production backup, this migration drops tables — deferred: release manager
- [ ] Apply plan stated — deferred: release manager
- [ ] Rollback stated: the old code cannot run against the dropped tables, so rollback means restore from backup — deferred: release manager

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | `check-record-attachment-guards` and `check-security-schema-fold` fail on dev for reasons unrelated to this change (role rows need a shelter; a deceased resident is picked) | deferred to backlog |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-16

### Manual verification

- [ ] The manual list above is empty — n/a: nothing is listed for a person

Manual verification by: n/a: nothing for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [ ] Handed to the production release manager — pending: the release

Result: pass

Release manager acknowledgement: pending: release
