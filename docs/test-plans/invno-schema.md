# Feature test plan — invno-schema

## Header

| | |
|---|---|
| Feature | Schema half of the invoice number: `bills.invoice_number` (optional, never unique) and `save_bill()` storing it |
| Backlog item | `docs/backlog.md` → **A bill carries no invoice number** (left open: t2-t4 remain) |
| Branch / worktree | `claude/invno-schema` @ `C:\Development\Animal_Shelter_invno-schema` |
| Dev server | not started — no UI surface in this PR |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-19 |
| Carries a migration? | yes — `0579_bill_invoice_number.sql` |
| Tested at SHA | 5f3ca79f7 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — task t1: a nullable invoice number on bills with an index, stored by `save_bill`, never unique, never required
- [x] Files/areas touched listed — `supabase/migrations/0579_bill_invoice_number.sql`, `supabase/harness/0579_bill_invoice_number_harness.sql`, `docs/decisions/2026-12-19-invoice-number-schema.md`, `docs/backlog-tasks.json`, this plan
- [x] Cards affected identified — none: `save_bill` still asks `bills.all` (and `bills.correct` on an edit), unchanged; admin and the signed-out public unaffected, no grant changed
- [x] Anything explicitly **out of scope** written down — the form, list, search, inbox screens and the importer are `invno-form` and `invno-import` (batch 2); no `src/app` change

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branch cut from current `origin/main` `f0807f608`; nothing newer at the time of the run
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`, every `<N>` `0`:

```
=== gates: typecheck exited 0 after 89s
=== gates: lint exited 0 after 164s
=== gates: test exited 0 after 156s
=== gates: build exited 0 after 408s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — `check-migration-numbers.mjs`: ok, `0579` against highest `0578`; the batch's only migration
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — dev 579 applied, 1 pending (mine); four older applied files report a changed checksum, none of them mine (line endings on this machine), left alone
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `dry-run 0579_bill_invoice_number.sql … ok`
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — `applying 0579_bill_invoice_number.sql … ok`
- [x] File is re-runnable — `add column if not exists`, `create index if not exists`, `create or replace function`, grants and owner restated as 0570 has them
- [x] Existing rows still read correctly after the change — the column is nullable and defaultless, so every existing bill reads `null`; `bills` select is table-wide so nothing lists columns
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness (`supabase/harness/0579_bill_invoice_number_harness.sql`, `HARNESS OK invno`). Asserted: create stores the trimmed number (`INV-00123/b` from padded input); no key and blank spaces both store null and the bill saves; the same number twice for one supplier saves (never unique); an edit omitting the key leaves the number and applies the other change; an edit with a new number changes it; a blank clears it; the Unallocated remainder and the over-total refusal still behave; lookup by supplier and number returns the right rows; a second shelter's header sees no numbers; anon reads no bills (jwt claims `role=anon` set)
- [x] Down-migration written, or the reason one is not needed is stated — not needed: additive column, index, and a function restated with the old behaviour preserved; old callers send no key and nothing changes
- [x] Production apply plan stated for the release manager — `0579_bill_invoice_number.sql` on `dbkodyyxxhtygxcxmfcu` before the batch-2 code deploys; additive

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, nothing in the app sends the key yet
- [ ] Data persists — n/a: no UI surface; persistence asserted in the §3 harness
- [ ] Create / edit / delete all exercised — n/a: no UI surface; create and edit exercised in the §3 harness
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no input refuses anything by design; the number is optional
- [ ] Boundary cases checked — n/a: no UI surface; blank, spaces, repeat and missing covered in §3

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | bills | unchanged | n/a — no policy or grant changed |
| exactly `bills` | save_bill | unchanged | harness saved and edited as a login holding `bills.all` and `bills.correct` |
| signed out | nothing | nothing | harness: anon reads no bills |

- [ ] Every login above tested — n/a: no access rule changed; the harness covers the card-holding login and anon
- [ ] A login that should not have access is blocked server-side — n/a: `save_bill`'s permission checks are untouched

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: nothing on screen changes
- [ ] Translatable strings — n/a: no strings added
- [ ] Mobile viewport — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [ ] The pages nearest the change still work — n/a: no code under `src/` changed; `save_bill`'s other behaviour proved in the harness
- [ ] Any shared file touched checked from a second page — n/a: no shared file touched
- [ ] **Every fault leaves a test.** n/a: fixes no fault; the harness `0579_bill_invoice_number_harness.sql` guards the new behaviour
- [ ] Nothing merged from `main` during `sync` was broken by this branch — n/a: nothing merged in, branch is on current `main`

## 7. Documentation

- [x] Backlog item left open on purpose; task `invno.t1` ticked in `docs/backlog-tasks.json` and t2-t4's `blockedBy` removed (t2-t4 remain open)
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-19-invoice-number-schema.md`
- [x] `README.md` still accurate — nothing in it concerns bill columns
- [ ] **Release notes.** n/a: nothing on screen changes; no user would notice a nullable column nothing reads yet
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** The live `save_bill` body was read from 0570 (the last file redefining it) and the harness ran against dev

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] Timezone-sensitive behaviour proved — n/a: no date logic
- [ ] Boundary or banding change assertions — n/a: no threshold or band
- [ ] Evidence pasted into this plan is the tool's actual output, unedited — n/a: the gates block above is pasted as printed; the harness result is quoted as its message
- [ ] Public pages re-checked — n/a: public pages untouched

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` line seen — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none added

### Migration ordering — *skip if no migration*

- [ ] Both a migration and code that reads it? — n/a: migration only; batch 2 code reads it later and needs this applied to production first
- [ ] `--env production --dry-run` run and clean — deferred: release manager
- [ ] Destructive migration backup — n/a: additive nullable column, not destructive
- [ ] Apply plan stated — deferred: release manager applies `0579` on production before the batch-2 deploy

### Rollback

- [ ] Rollback position stated — n/a: purely additive schema is safe to leave in place; the old `save_bill` behaviour is preserved for callers that send no key

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | low | `--status` reports four older applied files with a changed checksum (0567, 0571, 0573, 0574) | not mine; line-ending noise on this machine, left alone |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-19

### Manual verification

- [ ] The manual list above is empty — n/a: nothing on screen for a person to look at

Manual verification by: n/a: no UI surface, the change is a database column

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — pending: pasted when the PR is opened
- [ ] Handed to the production release manager — deferred: release manager

Result: pass

Release manager acknowledgement: pending: release manager
