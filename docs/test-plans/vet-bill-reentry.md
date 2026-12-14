# Feature test plan

---

## Header

| | |
|---|---|
| Feature | `scripts/load-vet-invoice-bills.mjs`: write vet bills from their own invoices, split into the invoice's lines |
| Backlog item | `docs/backlog.md` → `#bdsln` task 13 |
| Branch / worktree | `claude/vet-bill-reentry` @ `C:\Development\Animal_Shelter_vet-bill-reentry` |
| Dev server | not started — the change is a script, with no page or route |
| PR | see the PR this plan is committed on |
| Tested by / date | Claude (backlog manager session) / 2026-12-14 |
| Carries a migration? | no |
| Tested at SHA | the tip of `claude/vet-bill-reentry` at merge |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — one new script that writes a small set of vet bills from invoice figures, splits them into the invoice's own lines, and (with `--finish`) clears the visit's old typed cost and points the invoice at the bill. `#bdsln` t13 asked for exactly this and is ticked in this PR
- [x] Files/areas touched listed — `scripts/load-vet-invoice-bills.mjs` (new), `docs/decisions/2026-12-14-vet-invoice-reentry.md` (new), `docs/test-plans/vet-bill-reentry.md` (this), `docs/backlog-tasks.json` (t13 ticked). No routes, no `src/`, no `worker/`, no migrations
- [x] Cards affected identified — none are changed. The script writes through `save_bill()`, which asks `has_permission('bills.all')` before anything else, so the existing Bills card governs it exactly as it governs the Enter a bill screen. Admin and the signed-out public are unaffected
- [x] Anything explicitly **out of scope** written down — it does not void bills (deliberately: voiding is a Correct bills action on screen, with a reason and a name against it), does not create or move bill kinds (Lutan built the Medical Expenses tree by hand), and reads no document itself: the figures come from a file prepared by whoever read the invoices

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` — run output, unedited:

```
=== gates: typecheck SKIPPED — no changed path is TypeScript (--all forces it)
=== gates: lint — npm run lint
=== gates: lint exited 0 after 132s
=== gates: test — npm test
=== gates: test exited 0 after 99s
=== gates: build SKIPPED — no changed path is read by next build (only documents, CI config or top-level scripts changed) (--all forces it)
gates: typecheck=skipped lint=0 test=0 build=skipped
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [x] Existing rows still read correctly after the change — checked on production after the run: `list-old-vet-costs.mjs` fell from 6 rows to 3, and the 3 remaining are Chao Guay's 23 October visit (no invoice exists for it) and two `trial-1` rows belonging to another shelter. So each visit whose cost moved onto a bill stopped reporting a typed cost, and no visit that should have been left alone was touched
- [x] **Constraints and defaults exercised against real rows** — exercised by the run itself rather than by a harness, and the assertions are the script's own refusals, each proven: it refuses lines that do not sum to the invoice total in either direction; it refuses a kind, supplier, animal or visit that is missing or ambiguous; and it skips a visit that already carries a priced line, which was observed working — while Lutan's hand-entered bills were still live the dry run reported all three as already billed, and reported none once he had voided them. The read-back after the write was 3 bills, 9,370.00 baht and 12 lines naming a visit
- [x] Down-migration written, or the reason one is not needed is stated — not a migration. What it writes is undone the way any bill is: voided on the Correct bills screen, with a reason, and kept on file
- [x] Production apply plan stated for the release manager — already applied, on 2026-12-14, by Lutan's explicit go-ahead in chat after he read the dry run. Nothing is left for the release manager to apply

## 4. Functional checks

- [x] Happy path works end to end — dry run, then `--apply`, then an independent read of production. 3 bills, 12 lines, 9,370 baht, VAT zero
- [x] Data persists — read back from the database after the run, not from the script's own report
- [ ] Create / edit / delete all exercised — n/a: the script only creates. Editing and voiding a bill are screen actions, deliberately left there
- [x] Empty state renders sensibly — the `--finish` dry run reports `noReceiptFound` for a bill whose visit carries no invoice, rather than failing; none of the three hit it
- [x] Invalid input is rejected with a readable message, not a crash — a data file missing a supplier or a bill's fields, lines that do not sum to the total, an unresolvable kind, supplier, animal or visit, and an `--added-by` that matches no login all stop the run with a one-line reason before anything is written
- [x] Boundary cases checked — amounts are compared in satang (integers) rather than as decimals, so a sum that is a hundredth out is caught rather than rounded away; a short sum is refused as well as a long one

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| any login, through `save_bill()` | writing a bill | refused unless `bills.all` | unchanged — the script adds no new path to the database; `save_bill()` raises `bill.save_not_allowed` without the card |

- [x] Every login above tested — not by signing in, which a script has no session for: by reading `save_bill()`'s first statement, which checks `has_permission('bills.all')` before any other work. The script cannot bypass it, because it has no other way in
- [x] A login that should not have access is blocked server-side — same answer: the check is inside the database function, not in the script

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no page
- [ ] Manual updated — n/a: a script run by a session, not something a shelter user does
- [ ] Translatable strings go through the translation path — n/a: no user-facing strings
- [ ] Mobile viewport (375px) — n/a: no rendered surface
- [ ] Browser console clean — n/a: no rendered surface
- [ ] Network clean — n/a: no rendered surface

## 6. Regression

- [x] The pages nearest the change still work — not checked on screen, and that is listed below for a person. What was checked is the data those pages read: the three visits now carry no typed cost, each has a live bill whose lines name it, and each bill has its receipt
- [x] Any shared file touched — none. The script is new and nothing imports it; it borrows `scripts/lib/env.mjs`, `target-db.mjs` and `shelter-env.mjs` without changing them
- [x] Nothing merged from `main` during `sync` was broken by this branch — the branch adds one script and two documents and changes no shared code

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch** — `#bdsln` is not finished (tasks 9, 11 and 12 remain), so the item is not ticked; its task 13, which this closes, is marked done in `docs/backlog-tasks.json` in this PR with what was done and what proved it
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `docs/decisions/2026-12-14-vet-invoice-reentry.md`
- [x] `README.md` still accurate — unchanged and still accurate
- [ ] **Release notes.** — n/a: nothing appears, moves or disappears for a shelter user, an Admin or a product administrator. The three bills are data a user could already have typed; the change itself is one script in `scripts/`, which no screen reaches
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Every claim in the decision file names where it was read: the animal requirement at `0526:273`, the visit's cost at `0533`, the line VAT at `0527:108`, the card check in `save_bill()`'s first statement. The production figures are read-backs, not the script's own report

## 8. Pre-production gate

### Tested build

- [x] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — nothing is deployed from this PR; the script is run from a checkout, not shipped in a build
- [x] Deployed SHA matches the tested SHA — as above: no deploy

### On the deployed build

- [ ] Deployed to test — n/a: a script is not deployed
- [ ] Smoke-tested on `test.lannacare.org` — n/a: a script is not deployed
- [x] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** The script matches a visit by its Bangkok date — `(v.appointment_date at time zone 'Asia/Bangkok')::date` — rather than by a UTC date, so a visit recorded in the Thai morning is not looked for on the previous day. That conversion is done by the database, in the same form `list-old-vet-costs.mjs` and `expense_report` use, and the three 15 October visits were matched correctly from a machine running in UTC+7
- [x] **For a boundary or banding change, the assertions cover both edges** — the sum check is a boundary: it refuses both a total that is over and one that is under, not only the over case that `save_bill()` itself would have caught
- [x] **Evidence pasted into this plan is the tool's actual output, unedited** — the gates block in section 2 is the run's own output
- [ ] Public pages re-checked after a cache purge — n/a: no public page changes

### Deploy safety

- [x] `deploy: production → Supabase project <ref>` line read and the ref matches production — not a deploy, but the equivalent guard was exercised: the script calls `wrongDatabase()` before anything else, which is what stops a `--env production` run reaching a different project
- [ ] `strip-baked-env` seen in the deploy output — n/a: nothing is deployed
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secrets. It uses `SUPABASE_ACCESS_TOKEN` and the shelter id, both already required by the existing bill scripts

### Migration ordering

- [ ] Does this PR contain both a migration and code that reads it? — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] Production backup fresh for a destructive migration — n/a: no migration. The one destructive thing the script does, clearing a visit's typed cost, is recorded in this plan and in the decision file with the three values, so it can be put back by hand
- [ ] Apply plan stated — n/a: no migration

### Rollback

- [x] Rollback position stated, **including what it does not cover** — reverting the merge removes the script and the two documents, and nothing else. It does **not** undo the three bills, the cleared visit costs or the receipt links already written to production on 2026-12-14; those are undone on screen by voiding each bill, and the three cleared costs (2,100, 2,010 and 5,260) are written down in the decision file and in `#bdsln` t13 so they can be restored by hand if ever needed

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | The first run failed on a column named `archived`; the table has `archived_at` | fixed before any write — it was a dry run, and nothing had been written |
| 2 | low | Two attachment rows now point at one Drive file, and what a void should do with the paper was undefined | deferred to backlog: `#bphfl` t3 and t4, both answered by Lutan the same day |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | That the three bills read correctly on screen — the right animal, the right visit, four lines each under Medical Expenses, and the receipt openable from the bill | All bills on production |
| 2 | That each invoice is still openable from the animal's visit, which is what a doctor opens | the three 15 October clinic visits |
| 3 | That the Expenses figures show the three bills once and not twice, now the typed visit costs are cleared | Expenses on production |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (backlog manager session)  Date: 2026-12-14

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Lutan to look at the three bills, the visits and the Expenses figures on screen. He read and approved the dry run before it was applied, but has not yet said he has looked at the result

Manual verification by: pending: Lutan to check the three bills, their receipts and the Expenses figures on screen

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager — n/a by nature, and stated for them anyway: this PR deploys nothing, carries no migration, and the production write it describes has already happened with Lutan's go-ahead

Result: pass
