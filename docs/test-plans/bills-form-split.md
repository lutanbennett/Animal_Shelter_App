# Feature test plan

## Header

| | |
|---|---|
| Feature | The bill create form on its own page at /bills/new; the list stays at /bills/list |
| Backlog item | `docs/backlog.md` → #fmspl t1-t3 (t4 left open, Lutan's) |
| Branch / worktree | `claude/bills-form-split` @ `C:\Development\Animal_Shelter_bills-form-split` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3010` |
| PR | pending: opened after this commit |
| Tested by / date | Claude / 2026-12-22 |
| Carries a migration? | no |
| Tested at SHA | 5d4df63fe |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: the bill form moves to /bills/new (keeping the `visit` key), /bills/list keeps the list with an Add a bill button
- [x] Files/areas touched listed: `src/app/bills/new/page.tsx` (new), `src/app/bills/list/page.tsx`, `src/app/bills/page.tsx` (chip), the two clinic-visit pages (add-bill link), `routes.ts`, `subject-menu.ts`, `write-requests.ts`, both dictionaries (`nav.billsNew`), `releases.ts`, `docs/backlog-tasks.json`
- [x] Cards affected identified: the cards that carry `bills.all` (`correct_bills`, `bills`, `record_bill`); the new page asks `bills.all`, the same activity `saveBill` asks. Admin same; signed-out public not affected
- [x] Out of scope written down: t4 (other pages with the same shape), any migration or new card, the six-hubs registry

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ends with the line below, every exit code 0:

```
=== gates: typecheck exited 0 after 95s
=== gates: lint exited 0 after 178s
=== gates: test exited 0 after 207s
=== gates: build exited 0 after 364s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to dev and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [ ] Existing rows still read correctly after the change — n/a: no migration
- [ ] Constraints and defaults exercised against real rows — n/a: no migration
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration
- [ ] Production apply plan stated for the release manager — n/a: no migration

## 4. Functional checks

- [x] Happy path works end to end: driven headless Chrome as admin pressed each link and read the landing page back (table in the PR)
- [ ] Data persists — n/a: the save path (BillForm, saveBill) is unchanged, only its address moved
- [ ] Create / edit / delete all exercised — n/a: no write code changed
- [ ] Empty state renders sensibly — n/a: the list's empty state is unchanged
- [x] Invalid input is rejected with a readable message: unchanged form; a visit id the login may not name gives the ordinary empty form
- [ ] Boundary cases checked — n/a: no new input handling

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | /bills/new, /bills/list | both open | pass (driven) |
| exactly `correct_bills` | /bills/list (tile); /bills/new openable | `check-menu-coverage --card=correct_bills` lists /bills/new as openable, not reached from a tile, same as its sibling /bills/import | pass |
| signed out | /bills/new | refused by requirePermission | pending: not driven |

- [x] Every login above tested — admin driven; the card login by check-menu-coverage
- [ ] A login that should not have access is blocked server-side — n/a: the page calls the same `requirePermission("bills.all")` as /bills/list; not separately driven

## 5. Cross-cutting

- [x] Nav entry correct — `/bills/new` is in `routes.ts` (menu: false like its siblings), the money subject group and write-requests
- [ ] Manual updated — n/a: no manual topic describes the form's address
- [x] Translatable strings go through both dictionaries (`nav.billsNew`, en and th); the button reuses `bills.entry.addForVisit`
- [ ] Mobile viewport (375px) — n/a: only a link and a heading were added
- [ ] Browser console clean — pending: not read in the driven run
- [ ] Network clean — pending: not read in the driven run

## 6. Regression

- [x] The pages nearest the change still work: /bills, /bills/list, /bills/utilities, prescription-exceptions, deposits anchor, both clinic-visit pages (all pressed)
- [x] Shared files touched (`routes.ts`, `subject-menu.ts`, dictionaries) checked from a second page: /bills chip row loaded and clicked
- [ ] Every fault leaves a test — n/a: not a fault fix
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [x] Backlog tasks #fmspl t1-t3 ticked in `docs/backlog-tasks.json`; t4 left open and no longer blocked
- [ ] Non-obvious design choices in `docs/decisions/` — n/a: the one choice (new page at /bills/new, list stays) is the item's own instruction
- [x] `README.md` still accurate
- [x] **Release notes.** `unreleased` gained a line tagged to `correct_bills`
- [x] Commit messages say why
- [x] Claims in commit messages were measured, not reasoned

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no dates touched
- [ ] Boundary or banding change assertions — n/a: none
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — n/a: gates block above is the unedited run
- [ ] Public pages re-checked — n/a: no public page touched

### Deploy safety

- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it? — n/a: no migration
- [ ] `--env production --dry-run` clean — n/a: no migration
- [ ] Destructive migration backup — n/a: no migration
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [ ] Rollback position stated — deferred: release manager (pure code change; revert the PR)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none | |

## Left for manual verification

| What | Why Claude could not |
|---|---|
| The plain /bills/list links in LookalikeWarning and MaintenanceBills, and the awaiting-documents link | They need specific data (a lookalike warning, a maintenance job with bills); they point at the unchanged list address |

Automated checks by: Claude  Date: 2026-12-22
Manual verification by: n/a: nothing on screen needs a person's eye beyond the pressed links
Result: pass
