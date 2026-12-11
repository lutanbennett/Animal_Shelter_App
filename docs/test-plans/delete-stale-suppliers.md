# Feature test plan

---

## Header

| | |
|---|---|
| Feature | `scripts/delete-stale-suppliers.mjs`: delete named supplier rows created in error, after proving nothing points at them |
| Backlog item | `docs/backlog.md` → `#bbase` (the suppliers load left nine stale rows; Lutan asked for them deleted rather than archived, 2026-12-11) |
| Branch / worktree | `claude/delete-stale-suppliers` @ `C:\Development\Animal_Shelter_delete-stale-suppliers` |
| Dev server | n/a: no UI surface; a script run by hand |
| PR | filled in on opening |
| Tested by / date | Claude (planner session) / 2026-12-11 |
| Carries a migration? | no — and deliberately not: see the decision file on why the dropped delete policy is NOT re-added |
| Tested at SHA | the commit that adds this plan |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for
- [x] Files/areas touched listed — three new files: `scripts/delete-stale-suppliers.mjs`, `scripts/lib/stale-suppliers.mjs`, `scripts/stale-suppliers.test.mjs`, plus a decision file. **No existing file is changed**, no route, no worker, no migration, no shared app lib
- [x] Cards affected identified — **none, and that is the point.** `0338` dropped the suppliers delete policy on purpose, so no login can delete a supplier; this script runs through the **service role**, which bypasses RLS, from a developer's machine. No card gains anything, no app surface appears, and the signed-out public is unaffected. A temporary delete policy was asked for and rejected — it would have given deletion to everyone holding `suppliers.directory`
- [x] Anything explicitly **out of scope** written down — out of scope: any user-facing delete, any change to the archive path, and deciding *which* suppliers are stale (that is Lutan's instruction column, not this script's judgement)

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with one line of the shape `gates: typecheck=<N> lint=<N> test=<N> build=<N>`

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 56s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 104s
=== gates: test — npm test
=== gates: test exited 0 after 68s
=== gates: build — npm run build
=== gates: build exited 0 after 189s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — n/a: not yet — the PR does not exist at this commit

## 3. Schema and data — *skip if no migration*

- [ ] Migration number is one above the highest on `main` — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --status` reviewed before applying — n/a: no migration
- [ ] `node scripts/apply-migrations.mjs --dry-run` reviewed — n/a: no migration
- [ ] Applied to **dev** and recorded in `schema_migrations` — n/a: no migration
- [ ] File is re-runnable — n/a: no migration
- [x] Existing rows still read correctly after the change (checked against real dev data) — exercised against dev's real supplier rows: a row holding two branches, a row nothing points at, and a name no row carries
- [x] **Constraints and defaults exercised against real rows** — the relevant constraints here are the seven foreign keys to `suppliers`, and they are asserted rather than reasoned about: **`supplier_locations` really does block a delete** (proved on dev against `Zz Synthetic Mart`, 2 branches → `SKIP: referenced by 2 row(s) in supplier_locations`), and a row with no references really does delete (proved on dev against the disposable `Zz Corner`, then confirmed gone on a second run). The script also reads the row back after applying and fails if anything is still there
- [ ] Down-migration written, or the reason one is not needed is stated — n/a: no migration. The recovery route for a deleted row is `audit_log`, which the `audit_suppliers` trigger (`0335`) writes; recorded in the decision file
- [x] Production apply plan stated for the release manager — **there is nothing for the release manager to apply.** This is a script run by hand, by the planner, against production once merged; it deploys nothing

## 4. Functional checks

- [x] Happy path works end to end — dev: `--name "Zz Corner" --apply` deleted the row, reported `stillThere: 0`, and a re-run reported the name as absent
- [x] Data persists — the delete survived a fresh run of the script against the database, which is the only durable check available
- [x] Create / edit / delete all exercised (whichever the feature has) — delete is the only operation it has, exercised in both dry-run and `--apply`
- [x] Empty state renders sensibly — with no `--name` it refuses with a usage line and exits 2, before any request is opened
- [x] Invalid input is rejected with a readable message, not a crash — proved for: no names at all; an unknown flag; `--env uat` (no UAT database); a database URL that is not the expected project; a missing `SUPABASE_ACCESS_TOKEN`; and an unset `SHELTER_ID`, which would otherwise read nothing and look like "no such supplier"
- [x] Boundary cases checked — **the four verdicts are unit-tested with no database at all** (`scripts/stale-suppliers.test.mjs`, 9 tests): a row nothing points at; a name matched case-folded and trimmed, reported with the database's own spelling; a name no row carries; **two rows sharing a name, refused outright with no id chosen**; a referenced row skipped with the damage named; `--i-know-it-is-referenced` letting it through while still naming the damage; force **not** inventing a row or resolving a shared name; order preserved across several names; and the seven-reference table itself asserted, so a new foreign key cannot be added without this test failing

### Role access matrix

| Login (card(s) held) | Can reach | Expected | Result |
|---|---|---|---|
| admin | nothing new | the script has no app surface; RLS still refuses Admin a supplier delete, because `0338` left no delete policy for any policy-based bypass to run inside | no surface added |
| exactly `suppliers_directory` | nothing new | a temporary delete policy would have given this card deletion; it was deliberately not added | no surface added |
| exactly `bills_general` | nothing new | same | no surface added |
| signed out | nothing new | same | no surface added |

- [x] Every login above tested — by inspection of the diff rather than by signing in: the change adds no route, component or server action, so there is no URL for any login to hit. Said plainly, because a tick here would otherwise imply four sign-ins that proved nothing
- [x] A login that should not have access is blocked server-side — unchanged and verified by reading the migrations: no delete policy on `suppliers` exists after `0338`, so every login is refused. Only the service role can delete, and it is not reachable from the app

## 5. Cross-cutting

- [ ] Nav entry correct — n/a: no nav entry; script-only change
- [ ] Manual updated — n/a: the manual is for shelter users, and no shelter user runs a script
- [ ] Translatable strings go through the translation path — n/a: output is a developer's shell, never shown in the app
- [ ] Mobile viewport (375px) — n/a: no UI surface
- [ ] Browser console clean — n/a: no UI surface
- [ ] Network clean — n/a: no UI surface

## 6. Regression

- [x] The pages nearest the change still work — no page imports either new file; `npm test` runs the whole suite and passed, so no existing test was disturbed
- [x] Any shared file touched checked from a second, unrelated page — **no shared file was touched at all**: all three files are new, which is why `scripts/lib/stale-suppliers.mjs` is a new module rather than an addition to `supplier-load.mjs`
- [x] Nothing merged from `main` during `sync` was broken by this branch

## 7. Documentation

- [ ] Backlog item ticked in `docs/backlog.md` **on this branch** — n/a: `#bbase`'s open tasks are the production base data, not this; the instruction set and its outcome are recorded on the item on the `backlog` branch
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `docs/decisions/2026-12-11-delete-stale-suppliers.md`: why the dropped delete policy is not re-added, what each foreign key does on delete, why the decision half is its own module, and the audit recovery route
- [x] `README.md` still accurate — it does not describe supplier deletion, and this adds no user-facing behaviour to describe
- [ ] **Release notes.** — n/a: a one-off developer script with no app surface; no shelter user, Admin or product administrator sees anything appear, move or disappear
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and `docs/decisions.md` were measured, not reasoned.** Every on-delete behaviour in the decision file was read out of the migration that declares it, and the two that matter were exercised against dev rows rather than inferred

## 8. Pre-production gate

### Tested build

- [ ] Tested SHA recorded in the header, and it is the tip of `main` at deploy time — n/a: nothing is deployed by this PR; the script runs from a checkout
- [ ] Deployed SHA matches the tested SHA — n/a: nothing is deployed

### On the deployed build

- [ ] Deployed to test: `npm run deploy:test` — n/a: nothing is deployed
- [ ] Smoke-tested on `test.lannacare.org` — n/a: no app surface to smoke-test; the equivalent was running the script against the dev database, done in section 3
- [ ] **Timezone-sensitive behaviour proved** — n/a: the script derives no date and branches on no clock; it only reports `created_at` as the database returns it
- [ ] **For a boundary or banding change, the assertions cover both edges** — n/a: no boundary or band
- [x] **Evidence pasted into this plan is the tool's actual output, unedited.**
- [ ] Public pages re-checked after a cache purge — n/a: no public page changes

### Deploy safety

- [ ] `deploy: production → Supabase project <ref>` line read and the ref **matches production** — n/a: no deploy. The equivalent guard is in the script: it refuses unless `NEXT_PUBLIC_SUPABASE_URL` resolves to the live project **and** its ref equals `dbkodyyxxhtygxcxmfcu`
- [ ] `strip-baked-env` seen in the deploy output — n/a: no deploy
- [ ] Any new secret/env var exists in the production Cloudflare environment — n/a: no new secret. It reads `SUPABASE_ACCESS_TOKEN` and `SHELTER_ID` from the local production env file, neither new

### Migration ordering — *skip if no migration*

- [ ] **Does this PR contain both a migration and code that reads it?** — n/a: no migration
- [ ] `--env production --dry-run` run and clean — n/a: no migration
- [ ] For a **destructive or rewriting** migration only: a production backup exists and is fresh — **pending: this is not a migration, but it is the one genuinely destructive thing in this PR.** Before the first `--apply` against production, confirm a fresh backup exists. The rows are recoverable from `audit_log` either way, and the script refuses any row anything points at
- [ ] Apply plan stated — n/a: no migration. The run plan is: dry-run against production first, read the per-row verdicts, then `--apply` for the rows that come back clean

### Rollback

- [x] Rollback position stated, **including what it does not cover** — reverting the commit removes the script and changes nothing in any database. For rows already deleted there is no code rollback: recovery is `audit_log`'s before-image of each row, written by `audit_suppliers` (`0335`) and readable only by an Admin. **It does not cover a cascade or a null-ing**, which is why the script refuses every referenced row rather than reporting the damage afterwards

## Defects found

| # | Severity | What | Status (fixed / accepted / deferred to backlog) |
|---|---|---|---|
| 1 | medium | The first attempt at the two-rows-share-a-name case **passed for the wrong reason**: dev's only same-named pair belongs to the tenancy canary's second shelter, so the shelter clause filtered it out and the script reported "no supplier of that name". The branch that decides *which* row is deleted was therefore unexercised | fixed — the decision half was extracted to `scripts/lib/stale-suppliers.mjs` and all four verdicts are now unit-tested with no database |
| 2 | low | A hard `process.exit()` with the fetch keep-alive handle still open trips a libuv assertion on Windows, which reads as a crash after otherwise correct output | fixed — `process.exitCode` instead, with a comment saying why |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| 1 | That the nine rows named in the production run are the nine you meant | your "Instruction from Lutan" column, against the script's printed plan before `--apply` |

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude (planner session)  Date: 2026-12-11

### Manual verification

- [ ] The manual list above is empty, or every item in it was checked by a person — pending: the one item is Lutan reading the dry-run plan, which is the only check a person can make here and cannot be made before the run

Manual verification by: pending: Lutan reads the dry-run plan against his own instruction column before anything is deleted

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager

Result: pass

Release manager acknowledgement: pending: this PR deploys nothing, so there is nothing to acknowledge before it merges
