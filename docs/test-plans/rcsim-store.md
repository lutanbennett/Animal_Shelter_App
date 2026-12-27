# Feature test plan

## Header

| | |
|---|---|
| Feature | A store and loader for what each loaded receipt says |
| Backlog item | `docs/backlog.md` → #rcsim t1 |
| Branch / worktree | `claude/rcsim-store` @ `C:\Development\Animal_Shelter_rcsim-store` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3001` |
| PR | opened after this commit |
| Tested by / date | Claude / 2026-12-27 |
| Carries a migration? | yes |
| Tested at SHA | bf86e1d95 |

## 1. Scope and risk

- [x] Change is described in one sentence: a table for each bill receipt's text, phones and shop names, a loader, and per-supplier clues (the full read is a later pass)
- [x] Files/areas touched: `supabase/migrations/0649`, `supabase/harness/`, `scripts/load-receipt-texts.mjs`, `scripts/lib/receipt-text.mjs`, `worker/uat-refresh-plan.mjs` (not copied to UAT), the security registry, a decision file
- [x] Cards affected: cards granting `bills.all` (`bills`, `correct_bills`) may read the new table; nobody writes through the app; signed-out public none
- [x] Out of scope written down: the search (#rcsim t2), the test on 200 bills (t3), any screen, the full read

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly (already up to date)
- [x] `node scripts/gates.mjs` ends with every gate 0

```
=== gates: typecheck exited 0 after 80s
=== gates: lint exited 0 after 303s
=== gates: test exited 0 after 146s
=== gates: build exited 0 after 112s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main` (`check-migration-numbers.mjs --base origin/main`)
- [x] `apply-migrations.mjs --status` reviewed before applying (1 pending: 0649)
- [x] `apply-migrations.mjs --dry-run` reviewed (ok)
- [x] Applied to **dev** and recorded in `schema_migrations`
- [x] File is re-runnable
- [ ] Existing rows still read correctly after the change — n/a: a new table and view; no existing object is altered
- [x] Constraints exercised in a rolled-back harness (`supabase/harness/0649_attachment_texts_harness.sql`): a payment slip is refused, an extracted value updates, a typed value is kept
- [x] Down-migration: stated in the file header (drop the view and the table)
- [x] Production apply plan: `0649_attachment_texts.sql` on production in the next release, before any load; nothing in `src/` reads it, so order with the deploy does not matter

## 4. Functional checks

- [x] Happy path: 14 dev bill receipts listed, 13 loaded (1 marked a bank slip and skipped). The values were invented: dev's files are test fixtures, so no real reading was exercised
- [x] Data persists: read back from the database and over REST
- [x] Create / edit exercised: insert, re-run writes 0, one changed text writes 1, a typed phone survives a re-run
- [x] Empty state: a login without the card reads no rows
- [x] Invalid input is rejected (`scripts/receipt-text.test.mjs`; bad entries write nothing)
- [x] Boundary cases: values left out keep what is there; short phone fragments are dropped

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | no screen | Admin bypass | not driven: no screen |
| exactly `bills` | table and view over REST | 13 rows, 4 clues, write refused | as expected (403 on write) |
| exactly `view_residents` | table and view over REST | 0 rows, write refused | as expected (0 rows, 403) |
| signed out | nothing | anon revoked | not driven: no grant to anon in the file |

- [x] The two card logins were tested with a dev sign-in
- [x] A login without the card gets no rows server-side

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI
- [ ] Manual updated — n/a: no UI
- [ ] Translatable strings — n/a: none
- [ ] Mobile viewport — n/a: no UI
- [ ] Browser console clean — n/a: no UI
- [ ] Network clean — n/a: no UI

## 6. Regression

- [ ] The pages nearest the change still work — n/a: no page reads the new objects
- [ ] Any shared file touched checked from a second page — n/a: no shared app file touched
- [ ] Every fault leaves a test — n/a: this change fixes no fault
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: t1 includes reading the receipts, which is still to do; its task detail says so
- [x] Decision file `docs/decisions/2026-12-27-receipt-texts-store.md`
- [x] `README.md` still accurate
- [ ] **Release notes.** — n/a: no screen; nothing a user or Admin would see
- [x] Commit messages say why, not just what
- [x] Claims were measured, not reasoned

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: nothing derives today
- [ ] Boundary or banding assertions — n/a: no threshold
- [ ] Evidence pasted is the tool's actual output — n/a: no deploy evidence yet
- [ ] Public pages re-checked — n/a: not touched
- [ ] Deploy line matches production — deferred: release manager
- [ ] strip-baked-env line seen — deferred: release manager
- [ ] New secret or env var — n/a: none
- [ ] Migration and reading code in one PR — n/a: only a script reads it, run by hand after the apply
- [ ] `apply-migrations.mjs --env production --dry-run` — deferred: release manager
- [ ] Destructive migration backup — n/a: additive only
- [x] Apply plan stated: section 3
- [x] Rollback position: the schema is additive and safe to leave; dropping it needs a new migration

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | medium | The loader counted unchanged rows as written (the header statement's result came back) | fixed |
| 3 | medium | The new table was on neither UAT-refresh list; the coverage test failed | fixed |
| 2 | low | `check-public-views.mjs` on the shared dev database reports two leaked photo files (waiting and unassigned photos), objects this branch does not touch | accepted: for the planner |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything that could be verified without human eyes was run
- [x] Nothing is ticked that was not executed

Automated checks by: Claude  Date: 2026-12-27

### Manual verification

- [x] The manual list above is empty
Manual verification by: n/a: no screen for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: it is committed in the PR
- [ ] Handed to the production release manager — n/a: handed over by merging

Result: pass with accepted defects

Release manager acknowledgement: pending: the release pass
