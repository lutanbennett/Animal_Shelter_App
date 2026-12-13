# Feature test plan

## Header

| | |
|---|---|
| Feature | The Suppliers card reads and edits suppliers again; the Friends wizard offers a new supplier only to it |
| Backlog item | `docs/backlog.md` → `#sdcrd` |
| Branch / worktree | `claude/suppliers-card-policies` @ `C:\Development\Animal_Shelter_suppliers-card-policies` |
| Dev server | `node scripts/worktree.mjs dev` → `http://localhost:3005` |
| PR | opened after this commit |
| Tested by / date | Claude, 2026-12-13 |
| Carries a migration? | yes: `0537_suppliers_card_policies.sql` |
| Tested at SHA | 3f8c48998 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — 0537 gives `suppliers.directory` back to the supplier read and update policies and to `bill_kinds` read (t2, t3), and the wizard offers Supplier as a new business only with `suppliers.directory` at edit (t3, option a)
- [x] Files/areas touched listed — `supabase/migrations/0537_suppliers_card_policies.sql`; `src/app/management/shelter-friends/{actions.ts,new/page.tsx,new/FriendWizard.tsx}`; `src/lib/manual/en.ts`; `src/lib/releases.ts`; two decision files; backlog tick
- [x] Cards affected identified — `suppliers` gains read and update; `run_merch_shop` loses update (keeps read); `contacts` loses update (still reads via `friends.view` from its included `view_contacts`); `residents` loses its `contacts.directory` read path; `publish_shelter_friends` is no longer offered the new-Supplier type. Admin unaffected (bypass); signed-out public unaffected (no anon policy touched). Production read by the planner: no access in use today is lost
- [x] Anything explicitly **out of scope** written down — no new card, no change to `cards.ts`, no UAT or production apply, bill import scripts untouched

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>` — run in this worktree after the sync:

```
=== gates: typecheck exited 0 after 10s
=== gates: lint exited 0 after 182s
=== gates: test exited 0 after 99s
=== gates: build exited 0 after 77s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — `check-migration-numbers.mjs`: ok, 0537 against origin/main's highest 0536
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — the dry run printed it: 537 applied, 1 pending
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `dry-run 0537_suppliers_card_policies.sql … ok`
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — `applying 0537_suppliers_card_policies.sql … ok`
- [x] File is re-runnable — each policy is `drop policy if exists` then `create policy`
- [x] Existing rows still read correctly after the change — the suppliers list read the existing dev suppliers for each card (12 rows through the API)
- [ ] **Constraints and defaults exercised against real rows** — n/a: no constraint or default changes; the three policies were exercised against real dev rows with each card's own token instead (section 4 table: read counts and update row counts)
- [x] Down-migration written, or the reason one is not needed is stated — not written: re-running 0369's two supplier policies and 0305's bill_kinds policy restores the old text; stated in the file header
- [x] Production apply plan stated — `0537` on production (`dbkodyyxxhtygxcxmfcu`) with the next release; no code needs it first, the wizard change is safe either side

## 4. Functional checks

- [x] Happy path works end to end — a login holding only `suppliers` added, edited and archived a supplier from the screens
- [x] Data persists — each press was read back with the service role (phone `053999263`, `archived_at` and reason set)
- [x] Create / edit / delete all exercised — add, edit, archive (suppliers are archived, never deleted)
- [ ] Empty state renders sensibly — n/a: the empty list was the fault being fixed; no empty-state code changed
- [ ] Invalid input is rejected with a readable message — n/a: no validation changed; the new action refusal reuses the existing access message
- [ ] Boundary cases checked — n/a: no field, length or date handling changed

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | everything | unchanged, bypass | not re-driven: no Admin path touched |
| exactly `suppliers` | list, add, edit, archive, supplier page, branches, kinds picker | all work | all work; API read 12, bill_kinds 15, update 1 row |
| exactly `run_merch_shop` | suppliers read, shop page | reads, cannot update | read 12, update 0; shop page opens |
| exactly `contacts` | suppliers through the API | cannot update | read 12 (via `friends.view`), update 0 |
| exactly `publish_shelter_friends` | Friends wizard, new business | Partner only | Partner only; read 12, update 0 |
| `suppliers` + `publish_shelter_friends` | Friends wizard, new business | Partner and Supplier | Partner, Supplier |
| signed out | nothing | unchanged | not re-driven: no anon policy touched |

- [x] Every login above tested — admin and signed out excepted, reasons in the table
- [x] A login that should not have access is blocked server-side — `run_merch_shop`, `contacts` and `publish_shelter_friends` each updated 0 rows with their own token

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav change
- [x] Manual updated — the Shelter Friends wizard's Who step says Supplier needs the Suppliers card
- [x] Translatable strings go through the translation path — no new UI string; `check-thai-dictionary.mjs` clean
- [ ] Mobile viewport (375px) — n/a: one option removed from an existing select; no layout change
- [ ] Browser console clean — n/a: driven headless; no console capture taken
- [ ] Network clean — n/a: driven headless; every page reached rendered its heading
- [x] Hard-coded security check — `check-hard-coded-security.mjs`: no coded security outside the Admin bypass; `check-card-grants.mjs`: all passed; `check-permission-catalogue.mjs` pins the wizard page's new `suppliers.directory` decision

## 6. Regression

- [x] The pages nearest the change still work — suppliers list, add page, supplier page, branches, merch shop page, Friends wizard
- [x] Any shared file touched checked from a second, unrelated page — `manual/en.ts` and `releases.ts` are compiled by the build gate; the merch shop page loaded as a second page reading `suppliers`
- [x] Nothing merged from `main` during `sync` was broken by this branch — gates after the sync

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` **on this branch**
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `2026-12-13-suppliers-card-policies.md`; `2026-11-13-merch-shop-schema.md` corrected
- [x] `README.md` still accurate
- [x] **Release notes.** — `unreleased` gained a line: the Suppliers card works on its own again, and a new supplier in the Friends wizard needs the Suppliers card
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** — every result in the decision file is from the driven run

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — deferred: release manager
- [ ] Deployed SHA matches the tested SHA — deferred: release manager

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — deferred: release manager
- [ ] Smoke-tested on `test.lannacare.org` — deferred: release manager
- [ ] **Timezone-sensitive behaviour proved, not observed at a convenient hour.** — n/a: nothing here derives a date
- [ ] **For a boundary or banding change** — n/a: no threshold or cutoff
- [ ] **Evidence pasted into this plan is the tool's actual output, unedited.** — deferred: release manager, for the deploy output; the gates output above is unedited
- [ ] Public pages re-checked after a cache purge — n/a: the public site reads none of this

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read — deferred: release manager
- [ ] `strip-baked-env` seen in the deploy output — deferred: release manager
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none

### Migration ordering — *skip if no migration*

- [x] **Does this PR contain both a migration and code that reads it?** — no; `-- consumer: none`, and the wizard change does not depend on 0537
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — deferred: release manager
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — n/a: policies only, no rows touched
- [x] Apply plan stated — `0537` on production with the next release, before or after the deploy

### Rollback

- [x] Rollback position stated — a code rollback leaves 0537 in place, which is safe: older code reads the same tables; reverting the policies means re-running 0369's and 0305's text in a new migration

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | info | The brief expected `contacts` to stop reading suppliers; it still reads through `friends.view` (its included `view_contacts`), on 0338's read list by design | accepted — recorded in the decision file |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | none — every press was driven and read back | |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude  Date: 2026-12-13

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person — empty: every press was driven and read back

Manual verification by: n/a: nothing left for a person to look at; every press was driven headless and read back with the service role

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [ ] Checklist pasted into the PR — n/a: the PR body links it and summarises the proof
- [ ] Handed to the production release manager — n/a: handed over through the release's PR list

Result: pass

Release manager acknowledgement: n/a: not yet released
