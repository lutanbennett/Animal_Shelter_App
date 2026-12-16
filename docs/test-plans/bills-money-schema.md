# Feature test plan — bills-money-schema

## Header

| | |
|---|---|
| Feature | Schema half of the bill Discount and Deposit: two kinds, negative lines for those kinds only, a negative total only for a bill that settles a deposit, and `bill_lines.deposit_bill_id` |
| Backlog item | `#bdisc` t1 (schema half) and `#bdpst` t2 + t3, ticked in `docs/backlog-tasks.json` |
| Branch / worktree | `claude/bills-money-schema` @ `C:\Development\Animal_Shelter_bills-money-schema` |
| Dev server | not started — no UI surface in this PR |
| PR | pending |
| Tested by / date | Claude / 2026-12-16 |
| Carries a migration? | yes — `0543_bill_discount_and_deposit.sql` |
| Tested at SHA | `18d1a24c1` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — Discount and Deposit kinds, negative money for them only, and the deposit link, as the brief says
- [x] Files/areas touched listed — `supabase/migrations/0543_bill_discount_and_deposit.sql`, `supabase/harness/0543_bill_discount_and_deposit_harness.sql`, four refusal keys in `src/lib/i18n/dictionaries/en.ts` and `th.ts`, a decision file, `docs/backlog-tasks.json`, this plan
- [x] Roles affected identified — none sees a change: nothing in the app offers the kinds or the link yet. `save_bill` keeps its permission checks verbatim
- [x] Anything explicitly **out of scope** written down — the app half, the loader sidecar (`#bdisc` t3), negative VAT (`#bdisc` t4), the unsettled report (`#bdpst` t4)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` already merged, "Already up to date"
- [x] `node scripts/gates.mjs` ends with all four exit codes read from its output file:

```
=== gates: build exited 0 after 258s

gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — pending: read from the PR status before merging

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — `check-migration-numbers.mjs --base origin/main`: ok, `0543` against highest `0542`
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — dev 543 applied, 1 pending
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `0543 … ok`
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — `applying 0543_bill_discount_and_deposit.sql … ok`
- [x] File is re-runnable — `if not exists`, `drop … if exists`, `on conflict do nothing` and `create or replace` throughout
- [x] Existing rows still read correctly after the change — only relaxed checks and one nullable column; no row is rewritten
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness (`supabase/harness/0543_bill_discount_and_deposit_harness.sql`, run with `node scripts/run-harness.mjs`, ended `HARNESS OK bdisc-bdpst`). Proved: a new shelter has both kinds with VAT none; a negative Discount line saves; a negative Food line is refused (`bill.negative_line_kind`); an unlinked negative total is refused (`bill.negative_needs_deposit`); a refund bill linked to a deposit saves and the deposit nets to zero; one deposit settled by two final bills nets to zero; a link on a Food line is refused (`bill.deposit_link_kind`); a link to a bill with no deposit is refused (`bill.deposit_unknown`)
- [x] Down-migration written, or the reason one is not needed is stated — not needed: additive, and old code ignores the new kinds and column. The relaxed checks only allow more
- [x] Production apply plan stated for the release manager — `0543` on `dbkodyyxxhtygxcxmfcu` with the next release; `-- consumer: none`

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, no code reads these columns yet
- [ ] Data persists — n/a: no UI surface; persistence asserted in §3's harness
- [ ] Create / edit / delete all exercised — n/a: no UI surface; saves exercised through `save_bill` in §3's harness
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no UI input yet; the database refusals are asserted in §3 and worded in `en.ts` and `th.ts`
- [ ] Boundary cases checked — n/a: no UI surface; the boundaries are in §3

### Role access matrix

| Role | Can reach | Expected | Result |
|---|---|---|---|
| any card-holder | `save_bill` (card `bills.all`) | unchanged | n/a — no policy or grant changed; the harness saved as a login holding only `bills.all` |
| signed out | nothing | nothing | n/a — no grant changed |

- [ ] Every role above tested — n/a: no policy and no grant changed
- [ ] A role that should not have access is blocked server-side — n/a: access rules untouched

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface
- [ ] Translatable strings go through the translation path — n/a: four refusal keys are added to both dictionaries and `check-sql-refusal-keys.mjs` passes; Thai wording is not read by a Thai speaker (see Left for manual verification)
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — `0526`/`0527` rules were copied verbatim and only added to; the gates build compiles every reader
- [ ] Any shared file touched checked from a second, unrelated page — n/a: only two dictionary files gained keys
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged

## 7. Documentation

- [x] Backlog item ticked — tasks `bdisc.t1`, `bdpst.t2` and `bdpst.t3` ticked in `docs/backlog-tasks.json`; the two items stay open, each has open tasks. Searched the backlog for the deposit and discount items: no other item is closed
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-15-bill-discount-and-deposit-schema.md`
- [x] `README.md` still accurate — it does not describe bill kinds
- [ ] **Release notes.** — n/a: no screen offers a discount or deposit until the app half ships
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions` were measured, not reasoned** — rules proved in the harness; the `expense_report` finding is from reading 0539 and is labelled read-only

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: nothing here derives a date
- [ ] **Boundary or banding change** — n/a: no threshold or cutoff
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager; the gates output above is unedited
- [ ] Public pages re-checked after a cache purge — n/a: the public site reads none of this

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** — no; `-- consumer: none`. The app half reads it, so `0543` must be on production before that deploys
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists — n/a: additive, no row rewritten
- [x] Apply plan stated — `0543` on production with the next release, before the app half

### Rollback

- [x] Rollback position stated — code rollback does not revert `0543` and does not need to: older code ignores the new kinds and column

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `check-sql-refusal-keys.mjs` failed on four new keys not worded in the dictionaries | fixed — worded in `en.ts` and `th.ts` |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | The four Thai refusal sentences read naturally | `src/lib/i18n/dictionaries/th.ts`, keys `bill.negative_line_kind`, `bill.negative_needs_deposit`, `bill.deposit_link_kind`, `bill.deposit_unknown` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-16

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: Thai wording read by a Thai speaker

Manual verification by: pending: a Thai speaker reading four sentences

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it and summarises §3
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
