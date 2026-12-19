# The three unrecorded tables, and a PR check so the next one is caught before the nightly (#shrec)

Lutan's stream brief, 2026-12-19. The nightly shelter-separation check (`check-tenancy-shared-tables.mjs`) was red from 2026-12-15 on dev and production with three tables that have no `shelter_id` and no record: `clinic_id_map`, `uat_refresh_runs`, `uat_refresh_tables`. Missing paperwork, not a shown leak.

## t1: who can read them (live dev, 2026-12-19, not the SQL text)
All three: owner `postgres`, row security ON, one policy `definer_all` (ALL, `rls_definer`), **no grant to anon or authenticated**; rights only for `service_role` and `rls_definer`. So no login of any shelter can read them through the API. Recorded as shared in `docs/tenancy-shared-tables-registry.json` with `exportTreatment: none`. `clinic_id_map` held 5 rows on dev.

## clinic_id_map may have finished its job
It carries a phone, map link and address and exists only so 0564 could map old clinic ids to supplier organisations. Nothing in `src/` reads it. Its only references: 0564 itself (applied), `scripts/load-clinic-pairing.mjs` (the loader that fed 0564) and `worker/uat-refresh-plan.mjs` (lists it as keep-own on a UAT refresh). 0570 does not mention it. **Drop candidate**: a migration, not done here; for the planner to file (drop the table, delete the loader and the plan entry, delete its registry record in the same change). Production's copy not measured here.

## t2: why the PR job passed them
`check-tenancy-migrations.mjs` judged only rules 1-3 (view owner, definer function owner, RLS table has `definer_all`). All three tables enable RLS and carry `definer_all`, so rule 3 was satisfied; nothing ever asked about `shelter_id` or the registry. Fixed by **rule 4** in `scripts/lib/tenancy-migration-lint.mjs`: a `create table` in `public` with no `shelter_id` in its definition, none added by `alter table … add column` in the same file, and no registry entry, fails the PR (`tenancy-migrations` job, text only).

Judged from migration 0392 (`SHARED_FROM`): a retrospective run over every file flagged ~130 old tables whose `shelter_id` came from a later file; none from 0392 on.

## What rule 4 cannot see
`create table … (like x)` / `as select`; a `shelter_id` added by a LATER migration (the PR fails, fix by recording or adding it in the same file); tables made in DO blocks or dynamic SQL; whether a registry reason is true (the nightly reads live grants); other schemas (not judged, by design).

## Checked
Fixtures through the CLI: no column fails; with column passes; registered passes; `private.` table passes; column added later in the file passes. Unit test added in `scripts/check-tenancy-catalogue.test.mjs`. `--base origin/main` and the last ten migrations as new: no false alarm. Tables `nodoc-marker` adds will need a column or a record.

## Why nobody acted on a red nightly
Report only, no alert built. The run fails a GitHub workflow; GitHub emails the repo owner's notification address on a scheduled-workflow failure only for the last committer/schedule owner and it is easy to filter, and no session reads it, so red looked like normal state (the same lesson as the old `test-plan` red). Today a red run tells only whoever opens the Actions tab or `check-production.mjs`. Not established: where Lutan's notifications actually go.
