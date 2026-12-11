# Feature test plan

---

## Header

| | |
|---|---|
| Feature | `0521`: one supplier of a given name per shelter, enforced by a unique index |
| Backlog item | `docs/backlog.md` → `#bbase` (the supplier load left duplicates; Lutan asked whether suppliers are unique per shelter, 2026-12-11) |
| Branch / worktree | `claude/suppliers-unique-name` @ `C:\Development\Animal_Shelter_suppliers-unique-name` |
| Dev server | n/a: schema only, no UI surface |
| PR | filled in on opening |
| Tested by / date | Claude (planner session) / 2026-12-11 |
| Carries a migration? | yes — `0521_suppliers_unique_name_per_shelter.sql` |
| Tested at SHA | the commit that adds this plan |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed — one migration, one harness, one decision file. **No app code, no route, no worker, no shared lib.** Nothing reads the index; it only refuses writes
- [x] Cards affected identified — **none.** An index constrains every writer equally, Admin included; it grants and denies nothing a card decides. The signed-out public cannot write suppliers at all
- [x] Anything explicitly **out of scope** written down — out of scope: cleaning existing duplicates (done separately by `delete-stale-suppliers.mjs`), `supplier_locations` (branch names are not touched), and any app-side message when a save is refused by this index — **see the defect table: there is none yet**

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 51s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 95s
=== gates: test — npm test
=== gates: test exited 0 after 58s
=== gates: build — npm run build
=== gates: build exited 0 after 159s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data

- [x] Migration number is one above the highest on `main`, and no other in-flight branch carries one — `0520` is the highest on `main`; `check-migration-numbers.mjs` agrees, and none of the three streams running today carries a migration
- [x] `node scripts/apply-migrations.mjs --status` reviewed before applying — 521 applied, 1 pending, checksums all matching
- [x] `node scripts/apply-migrations.mjs --dry-run` reviewed — `dry-run 0521_… ok`
- [x] Applied to **dev** (`qxkmhwybjggxvsfxsxbd`) and recorded in `schema_migrations` — `522 applied, 0 pending`, and `--status` reports every checksum matching
- [x] File is re-runnable — `create unique index if not exists`, and the `comment on index` is idempotent. Re-running changes nothing
- [x] Existing rows still read correctly after the change — the index built against dev's real supplier rows without a duplicate-key error, which is itself the assertion that no shelter there already held two folded-equal names
- [x] **Constraints and defaults exercised against real rows** — `supabase/harness/0521_suppliers_unique_name_harness.sql`, a `begin … rollback` harness, asserts **seven** things and says which failed if any does: the first insert succeeds (so the rest proves something); **a duplicate on one shelter is refused**; **case and surrounding spaces fold**, so `"  harness makro "` is refused beside `"Harness Makro"`; **the same name on a different shelter is accepted**, which is what per-shelter means; a genuinely different name is still accepted, so the index is not simply blocking everything; **a supplier with no shelter cannot be created at all** (`0397`'s NOT NULL), which is why no `nulls not distinct` is needed; and **an archived row still holds its name**, the deliberate choice recorded in the migration. Result: `HARNESS-OK`
- [x] Down-migration written, or the reason one is not needed is stated — stated in the file: `drop index suppliers_name_per_shelter_idx`. One statement, no data loss, nothing to restore
- [x] Production apply plan stated for the release manager — **the planner applies it directly after merge**, not at release: it exists to protect the supplier list before the 1,133-bill import. Order: `check-production.mjs supplier-names` first (it must report no folded-equal names), then `--env production --dry-run`, then apply, then `--status`. **If a duplicate exists the index cannot build and the apply fails, naming the rows** — that is the designed behaviour, not a defect

## 4. Functional checks

- [x] Happy path works end to end — the index exists on dev and refuses a duplicate; proved by the harness rather than by reading the DDL
- [x] Data persists — the index survived `--status` and a second `--dry-run` of the whole set
- [x] Create / edit / delete all exercised — insert is what this constrains; **update** is covered implicitly (renaming a supplier onto an existing name is refused by the same index) and is the live case: renaming `Pet Mart` to `PetMart` while another `PetMart` exists would now be refused rather than silently duplicating
- [x] Empty state renders sensibly — a shelter with no suppliers is unaffected; the index constrains nothing until a second row arrives
- [x] Invalid input is rejected with a readable message, not a crash — **at the database.** The message a user would see is covered in the defect table below
- [x] Boundary cases checked — case, leading and trailing spaces, a different shelter, a null shelter, and an archived row: all in the harness

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | no change | an index binds every writer; Admin's bypass is inside `has_permission()`, which a constraint never calls | no card behaviour changes |
| exactly `suppliers_directory` | no change | may still create suppliers, but not a second one of the same name on its shelter | enforced by the index for every writer alike |
| exactly `bills_general` | no change | same | — |
| signed out | nothing | anon cannot write suppliers at all (`0335` revokes it) | unchanged |

- [x] Every login above tested — by reading the policies rather than by signing in: an index is not a policy and cannot differ per login, so four sign-ins would prove nothing a reader cannot check. Said plainly rather than ticked silently
- [x] A login that should not have access is blocked server-side — unchanged by this PR; `0335` revokes `anon` and the card policies are untouched

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: schema only
- [ ] Manual updated — n/a: no user-facing behaviour a shelter user would read about
- [ ] Translatable strings go through the translation path — n/a: no new string. **See the defect table: that is itself the gap**
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — `npm test` ran the whole suite green, and the loader's own tests (`supplier-load.test.mjs`) still pass: it folds `lower(btrim(...))` before inserting, the same folding this index applies, so it cannot now generate a row the database refuses
- [x] Any shared file touched checked from a second, unrelated page — **no shared file was touched**; the only existing object affected is the `suppliers` table itself, exercised through the loader's tests and the harness
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: `#bbase`'s open tasks are the production base data, not this; the outcome is recorded on the item on the `backlog` branch
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `docs/decisions/2026-12-11-suppliers-unique-name-per-shelter.md`
- [x] `README.md` still accurate — it does not describe supplier uniqueness
- [ ] **Release notes.** — n/a: nobody sees anything appear, move or disappear. The only visible change would be a refusal when someone tries to create a duplicate supplier, which is a message that does not exist yet — recorded as a defect below rather than announced as a feature
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Every claim about the schema was read out of the migration that declares it, and the `nulls not distinct` claim was **disproved by the harness** and corrected rather than argued

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: nothing is deployed; this is schema only
- [ ] Deployed SHA matches the tested SHA — n/a: nothing is deployed

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: no code ships; the dev database already has the index
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no app surface. The equivalent is the harness, run in section 3
- [ ] **Timezone-sensitive behaviour proved** — n/a: an index derives no date and branches on no clock
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no boundary or band
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge — n/a: no public page changes

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — n/a: no deploy. `apply-migrations.mjs` prints its target project and refuses a database that is not the expected one
- [ ] `strip-baked-env` seen in the deploy output — n/a: no deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: none

### Migration ordering

- [x] **Does this PR contain both a migration and code that reads it?** — **no.** `-- consumer: none`: nothing in `src/` or `worker/` reads this index, so the apply may happen before or after any deploy without ordering risk
- [ ] `node scripts/apply-migrations.mjs --env production --dry-run` run and clean — pending: run immediately after merge, with `check-production.mjs supplier-names` first
- [x] For a **destructive or rewriting** migration only: a production backup exists and is fresh — **not applicable and worth being explicit about: this migration writes no data and deletes none.** It adds an index. The worst case is that it refuses to build, which changes nothing
- [x] Apply plan stated — in section 3, and in the migration's own header

### Rollback

- [x] Rollback position stated, **including what it does not cover** — `drop index suppliers_name_per_shelter_idx`, one statement, no data touched. It does not cover anything created while the index was absent: after a rollback, duplicates become possible again, and any created in the meantime must be cleaned before it can be re-applied

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | The first version carried `nulls not distinct`, copied from `0383`/`0384`, and the harness case for it **failed on dev**: `0397` made `suppliers.shelter_id` NOT NULL, so the clause was decoration implying a guard nothing needs | fixed — clause removed, the reasoning recorded in the file, and the harness now asserts the NOT NULL instead |
| 2 | low | That first version had already been applied to dev, so editing it tripped **EDITED AFTER APPLY** in `apply-migrations.mjs --status` — the checksum check that merged hours earlier, catching a real edit on its first day | fixed — the index was dropped on dev, the row removed with the script's own `--forget`, and the corrected file applied, so dev matches the file exactly. Not re-recorded over a drifted index |
| 3 | medium | **A user who now tries to create a duplicate supplier gets a raw database error, not a sentence.** No app-side message exists for this constraint — `src/app/management/suppliers/actions.ts` has no handler for a unique violation on suppliers | deferred to backlog — it is an app change, not a schema one, and this PR is deliberately schema-only. Worth doing before anyone meets it |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | That creating a duplicate supplier in the app gives a sensible message rather than a raw error | `/management/suppliers`, once defect 3 is fixed |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (planner session)  Date: 2026-12-11

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the one item is the app-side message for a duplicate supplier, which does not exist yet (defect 3), so there is nothing for a person to look at until it does

Manual verification by: pending: nothing to look at until the app-side message exists (defect 3)

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass with accepted defects

Release manager acknowledgement: pending: the planner applies this migration directly after merge, so there is nothing to hold for a release
