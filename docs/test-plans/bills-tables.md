# Test plan: bills-tables (#bdsln step 1)

| | |
|---|---|
| Feature | One bill path, schema step |
| Backlog item | `docs/backlog.md` → `#bdsln` |
| Branch / worktree | `claude/bills-tables` @ `C:\Development\Animal_Shelter_bills-tables` |
| Dev server | http://localhost:3001 |
| PR | #2333, then the VAT follow-up |
| Tested by / date | Claude, 2026-12-12 |
| Carries a migration? | yes |
| Tested at SHA | d7d7e4a0b |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for: new `bills` and `bill_lines` tables with `save_bill`, the total rule and the one Bills activity
- [x] Files/areas touched listed: `supabase/migrations/0525`, `0526`, a harness, `src/lib/permissions`, bills settings add-kind form, dictionaries, audit labels, security registry, walkthrough
- [x] Cards affected identified: `bills` and `correct_bills` gain `bills.all`; `bill_sites` sees a VAT choice on add-kind; Admin unchanged, signed-out public unaffected
- [x] Anything explicitly **out of scope** written down: no new screens, no old table dropped, nothing on production

Follow-up (0527): line VAT worked out at 7/107, typed override kept, lines reconciled with the header VAT within 1 baht or 0.5% of it.

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with every gate 0

```
=== gates: typecheck exited 0 after 54s
=== gates: lint exited 0 after 151s
=== gates: test exited 0 after 77s
=== gates: build exited 0 after 232s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying (the apply run listed the pending files)
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: 0526 cannot dry-run alone because it uses the enum value 0525 adds
- [x] Applied to **dev** and recorded in `schema_migrations` (0526 was forgotten and re-applied once before merge to fix the seed function)
- [x] File is re-runnable: 0526 was applied a second time cleanly
- [x] Existing rows still read correctly after the change: the report's new branch reads empty tables, and existing kinds gained only `vat_rule`
- [x] **Constraints and defaults exercised against real rows** in a rollback harness: ends `HARNESS OK bdsln` (over total refused, remainder line typed, unpriced saves, utility and treatment rules, VAT presets, card refusals, voided not counted; for 0527: VAT worked out, both tolerance bounds either side, typed and remainder VAT, refusals)
- [ ] Down-migration written — n/a: additive, nothing on production reads the new tables; dropping them and the columns undoes it
- [x] Production apply plan stated: 0525, 0526 then 0527 on production in the next release, before the deploy

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no screen uses the tables yet; `save_bill` proven in the harness
- [ ] Data persists — n/a: no screen uses the tables yet
- [ ] Create / edit / delete all exercised — n/a: database only, covered by the harness
- [ ] Empty state renders sensibly — n/a: no new screen
- [x] Invalid input is rejected with a readable message: refusal keys worded in both languages, checked by `check-sql-refusal-keys`
- [x] Boundary cases checked: zero amount, unpriced and free lines, over and under the total

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| no bills activity (harness) | `save_bill` | refused | refused |
| `bills.all` only (harness) | `save_bill`, no void | saves, cannot correct or void | as expected |
| `bills.all` and `bills.correct` (harness) | correct and void | allowed | as expected |

- [x] Every login above tested
- [x] A login that should not have access is blocked server-side

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [ ] Manual updated — n/a: no new screen; the add-kind form carries its own field label
- [ ] Translatable strings go through the translation path — n/a: fixed dictionary strings only, checked by `check-thai-dictionary`
- [x] Mobile viewport (375px): no overflow on Bills settings
- [x] Browser console clean on Bills settings
- [x] Network clean: no 4xx or 5xx on Bills settings

## 6. Regression

- [x] The pages nearest the change still work: Bills settings (added a kind, reloaded, read the row back, removed it)
- [ ] Any shared file touched checked from a second page — n/a: only additive keys in shared files, typechecked
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked — n/a: the item stays open; its schema task is ticked in `docs/backlog-tasks.json`
- [x] Non-obvious design choices added as a new file in `docs/decisions/`
- [ ] `README.md` still accurate — n/a: README does not describe the bill tables
- [ ] **Release notes.** n/a: the VAT follow-up adds only refusal wording for a save no screen calls yet; the line for the VAT choice shipped with #2333
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decisions were measured, not reasoned.**

## 8. Pre-production gate

- [ ] Tested SHA recorded in the header — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager
- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on test — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: the only "today" is the database default, as the old bill tables had
- [ ] Boundary assertions cover both edges — n/a: the total rule is proven either side in the harness
- [ ] Evidence pasted is the tool's actual output — deferred: release manager
- [ ] Public pages re-checked — n/a: no public surface
- [ ] `deploy: production` line read — deferred: release manager
- [ ] `strip-baked-env` seen — deferred: release manager
- [ ] Any new secret/env var — n/a: none
- [x] **Migration and code that reads it:** yes. 0525 and 0526 must be applied to production before the deploy, because Bills settings writes `vat_rule`
- [ ] Production dry run — deferred: release manager
- [ ] Backup for destructive migration — n/a: additive only
- [x] Apply plan stated: 0525, 0526, 0527, production, before the deploy
- [x] Rollback position stated: roll the Pi back with `deploy-pi.sh --ref`; the additive schema stays, but the old add-kind form would then be refused (`vat_rule` required)

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| | | | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-12

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: nothing left that needs a person; the form was driven in a headless browser

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the committed file is the record
- [ ] Handed to the production release manager — n/a: not yet, merges with the stream

Result: pass

Release manager acknowledgement: pending: release manager
