# Feature test plan

## Header

| | |
|---|---|
| Feature | A failed filing is retried without recording twice |
| Backlog item | `docs/backlog.md` → `#updct` t8, t9 |
| Branch / worktree | `claude/updct-saves` @ `C:\Development\Animal_Shelter_updct-saves` |
| Dev server | `http://localhost:3006` |
| PR | n/a: opened after this commit |
| Tested by / date | Claude, 2026-12-31 |
| Carries a migration? | no |
| Tested at SHA | 13580e0f3 |

## 1. Scope and risk

- [x] Change is described in one sentence: after a failed filing, a retry records no second blood test and no second bill card
- [x] Files/areas touched listed: `src/app/blood-tests/new/BloodTestForm.tsx`, `src/lib/uploads/attach-older.ts`, `src/lib/uploads/move-first.ts`
- [x] Cards affected identified: those that log blood tests (`medical.blood_tests`) or file bills (`bill_inbox`); no card gains or loses anything
- [x] Out of scope: `/api/bills/new` keeps a card whose photo did not store (#nodoc t39); unchanged

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with all four gates at 0

```
=== gates: typecheck exited 0 after 55s
=== gates: lint exited 0 after 118s
=== gates: test exited 0 after 106s
=== gates: build exited 0 after 193s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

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

- [x] Happy path works end to end: a good staged bill made one card; a retried report was filed and the page moved to Blood tests
- [x] Data persists: counts and the upload's record link read back from the database
- [ ] Create / edit / delete all exercised — n/a: only creation changed
- [ ] Empty state renders sensibly — n/a: no list changed
- [x] Invalid input is rejected with a readable message: a failed Drive move and a failed attach both show one
- [ ] Boundary cases checked — n/a: no input rules changed

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | blood test form, attach route | works | pass |

- [ ] Every login above tested — n/a: no access rule changed; only admin was driven
- [ ] A login that should not have access is blocked server-side — n/a: the route's checks are untouched

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: the manual does not describe failed filings
- [x] Translatable strings go through the translation path: the only words added are the existing `t.common.retry`
- [ ] Mobile viewport (375px) — n/a: one existing ActionButton in the form's column
- [ ] Browser console clean — n/a: forced failures log errors by design; not inspected
- [ ] Network clean — n/a: the failures were forced

## 6. Regression

- [x] The pages nearest the change still work: the blood test form, and the attach route with a good bill
- [ ] Shared files checked from a second page — n/a: no shared component changed
- [x] Every fault leaves a test: `src/lib/uploads/move-first.test.mjs` (bills). The form fault has no unit test (no component test harness); it was driven before and after
- [x] Nothing merged from `main` during `sync` was broken by this branch (already up to date)

## 7. Documentation

- [x] Backlog tasks ticked in `docs/backlog-tasks.json` (the story stays open)
- [x] Decision file `docs/decisions/2026-12-31-updct-saves.md`
- [ ] `README.md` still accurate — n/a: nothing there describes this
- [x] **Release notes.** A line added to `unreleased`
- [x] Commit messages say why
- [x] Claims were measured: see the figures below

Driven proof on dev, headless Chrome.

- Old code, forced move failure: bill cards 78 → 79 → 80 on two presses. New: 81 → 81 → 81; a good file then made 82.
- Old code, forced attach failure: Save stayed on screen and a second press took the resident's tests 5 → 6. New: no Save button; a failed Retry and a good Retry left the count at 4, then the report was filed.

## 8. Pre-production gate

- [ ] Tested SHA is the tip of `main` at deploy — deferred: release manager
- [ ] Deployed SHA matches — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone behaviour — n/a: no date logic changed
- [ ] Boundary assertions — n/a: no threshold changed
- [x] Evidence is the tool's output, summarised figures only
- [ ] Public pages re-checked — n/a: no public page changed
- [ ] Production deploy ref — deferred: release manager
- [ ] strip-baked-env seen — deferred: release manager
- [ ] New secrets — n/a: none
- [ ] Migration ordering — n/a: no migration
- [ ] Production dry-run — n/a: no migration
- [ ] Backup — n/a: no migration
- [ ] Apply plan — n/a: no migration
- [ ] Rollback position stated — deferred: release manager (code only; redeploy the previous SHA)

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | A successful Retry with a picked file left no way off the page | fixed |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-31

### Manual verification

- [x] The manual list above is empty

Manual verification by: n/a: nothing left for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: PR
- [ ] Handed to the production release manager — pending: the release manager picks this up at the next release

Result: pass

