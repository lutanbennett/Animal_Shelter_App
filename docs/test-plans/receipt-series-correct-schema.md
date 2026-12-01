# Feature test plan — receipt-series-correct-schema

## Header

| | |
|---|---|
| Feature | Schema half of #rcpsx: `0462` lets a product administrator correct a shelter's receipt series while nothing has been issued under it, and tells the console whether that is still possible |
| Backlog item | `docs/backlog.md` → `#rcpsx` (left open: the app half on the same branch lineage ticks it) |
| Branch / worktree | `claude/receipt-series-correct` @ `C:DevelopmentAnimal_Shelter_receipt-series-correct` |
| Dev server | not started — no UI surface in this PR |
| PR | pending: number known once opened |
| Tested by / date | Claude / 2026-12-01 |
| Carries a migration? | yes — `0462_receipt_series_correctable.sql` |
| Tested at SHA | `a8e67b7c5` |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — a shelter that has issued no receipts can have its letters corrected; one that has issued a receipt is still refused
- [x] Files/areas touched listed — `supabase/migrations/0462_receipt_series_correctable.sql`, `supabase/harness/receipt_series_correctable.sql`, `docs/hard-coded-security-registry.json`, `docs/decisions/2026-12-01-receipt-series-correctable.md`, this plan. Nothing under `src/`
- [x] Cards affected identified — none: both functions are product-admin only (outside the card system, declared in the registry); no card, grant or policy changes
- [x] Anything explicitly **out of scope** written down — the console screen (app half), and the already-issued case, which is Lutan's to answer

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — branched from `origin/main` at `94b749d06`; nothing new on main since
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — closing lines from this run:

```
gates: typecheck=0 lint=0 test=0 build=0
```

All four gates passed in this worktree.

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — `check-migration-numbers.mjs`: `ok — 0462_receipt_series_correctable.sql (against origin/main 94b749d06, highest 0461…)`; no open PRs
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — only 0462 pending
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `dry-run 0462_receipt_series_correctable.sql … ok`
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — `applying 0462_receipt_series_correctable.sql … ok`
- [x] File is re-runnable — `create or replace` for the setter, `drop function if exists` then `create` for the list
- [x] Existing rows still read correctly after the change — no table changed; the list function gains one column at the end
- [x] **Constraints and defaults exercised against real rows** in a `begin; … rollback;` harness on dev, with aal2 product-admin claims set. Output: `HARNESS OK: unissued series corrected, old counter removed, new at 1; issued series refused with its own message; letters and other-shelter checks hold; issuers still editable`. The issued case moves the counter; the receipt-row signal is not separately exercised (a row needs a donation behind it)
- [x] Down-migration written, or the reason one is not needed is stated — not needed: re-apply 0419's setter and 0460's list (file header)
- [x] Production apply plan stated for the release manager — `0462` on `dbkodyyxxhtygxcxmfcu` with any release; it needs `0460` first

## 4. Functional checks

- [ ] Happy path works end to end — n/a: no UI surface, no code reads this column yet
- [ ] Data persists — n/a: no UI surface; accepted values asserted in the §3 harness
- [ ] Create / edit / delete all exercised — n/a: no UI surface; updates exercised in the harness
- [ ] Empty state renders sensibly — n/a: no UI surface
- [ ] Invalid input is rejected with a readable message, not a crash — n/a: no UI input yet; the database refusals are asserted in the harness
- [ ] Boundary cases checked — n/a: no UI surface; the boundary values (empty array, null element, unknown name) are in the harness

### Access matrix

| Login | Can reach | Expected | Result |
|---|---|---|---|
| any login | the two functions | product-admin only, unchanged | n/a — unchanged by this PR; no grant or policy added |
| signed out | the column | refused | n/a — as above |

- [ ] Every login above tested — n/a: no grant or gate changed; the harness proves aal2 product admin, 0419's gates are kept verbatim
- [ ] A login that should not have access is blocked server-side — n/a: no screen and no new access path

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no UI surface
- [ ] Manual updated — n/a: no UI surface yet
- [ ] Translatable strings go through the translation path — n/a: no strings
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [ ] The pages nearest the change still work — n/a: the console needs a product-admin login with two-step, which a worktree cannot get; the extra column is ignored by today's screen
- [ ] Any shared file touched checked from a second, unrelated page — n/a: no shared app file touched
- [x] Nothing merged from `main` during `sync` was broken by this branch — nothing was merged

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` — n/a: left open, the app half ticks it
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-01-receipt-series-correctable.md`
- [x] `README.md` still accurate — it does not describe receipt series
- [ ] **Release notes.** — n/a: no screen changes in this PR; the note question is the app half's
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decision files were measured, not reasoned** — the counter's movement read from 0395/0416/0419; the behaviour is the harness output above

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved** — n/a: no dates
- [ ] **Boundary or banding change** — n/a: no threshold
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited** — deferred: release manager, for the deploy output; the harness and gates output above is unedited
- [ ] Public pages re-checked after a cache purge — n/a: no public page reads these functions

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in production — n/a: none

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** — no; the header names the app-half readers
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists — n/a: additive only
- [x] Apply plan stated — `0462` on production with any release, before the app half deploys

### Rollback

- [x] Rollback position stated — code rollback does not revert `0462` and need not: today's screen ignores the extra column, and the setter only refuses less

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| | | none | |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — no UI surface | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-01

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: no UI surface

Manual verification by: n/a: no UI surface in this PR

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it and summarises the harness
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list, as every schema PR is

Result: pass

Release manager acknowledgement: n/a: not yet released
