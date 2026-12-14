# 2026-12-14 — Refreshing UAT from production: the app half (#uatrf t7)

**Specification:** `docs/decisions/2026-12-14-uat-refresh-schema.md` (0538). This file records what the app half decided on
top of it. **Code:** `worker/uat-refresh.mjs` (the copy module), `worker/uat-refresh-plan.mjs` (the constant),
`worker/index.mjs` (the trigger), `src/app/platform/uat-refresh/` (the console page),
`scripts/check-uat-refresh-coverage.test.mjs` + `scripts/lib/schema-from-migrations.mjs` (the coverage check).

## What Lutan has to do (#uatrf t8), and nothing else

1. In the Supabase account that holds **UAT and nothing else** (the second account), create an access token **named
   "UAT refresh from production"**.
2. Set it on the **production** Worker as the secret **`UAT_REFRESH_ACCESS_TOKEN`**.
3. Deploy production. The UAT project ref is already in production's `wrangler.jsonc` vars (`UAT_REFRESH_PROJECT_REF`), and
   the refresh trigger ships with the deploy.

Until the secret is set, the refresh trigger **does nothing at all**: no request of any kind (unit-tested, and run on dev:
`skipped, not set: UAT_REFRESH_ACCESS_TOKEN | requests made: 0`). A run pressed before then simply waits, and the console says
what that means and offers Stop.

## Decisions this stream made

### UAT is written as SQL under replica role, not through PostgREST — the largest judgement here

Read on dev 2026-12-14: UAT's tables carry **296 triggers**: `record_audit` on 59 tables, `queue_translations` on 15, stamps
that overwrite `created_by`/`updated_at`, guards that refuse a back-dated prescription or a weight for a deceased resident,
`assign_resident_code`, `close_prior_placement`, `user_roles_keep_an_admin`, `audit_log_refuse_change`. Through PostgREST every
copied row would fire them: rewritten history, refused rows, thousands of audit rows and queued translations, and UAT's
`shelters` could not even be cleared (`audit_log` and `user_roles` hold no-action foreign keys to it). So each write is **one
transaction under `session_replication_role = replica`** sent to UAT's Management API SQL endpoint: triggers and foreign-key
checks are off for that transaction only, exactly as the per-shelter export loads (`scripts/lib/shelter-export.mjs`).

**What that means for the key.** The UAT write key is a **Supabase access token**, not UAT's service-role key (which cannot
run SQL). An access token reaches the whole account it is made in, **which is why it must be made in the account holding only
UAT**. It never reaches production: production's project lives in the other account. The copy also **refuses a target ref equal
to the Worker's own database** before any request.

**The read side is production's own service-role key through PostgREST**, select only, one page of 250 rows per request in key
order. Progress is written only through `record_uat_refresh_run` / `record_uat_refresh_table`, as the specification's (a) asked.
Recorded in `docs/hard-coded-security-registry.json` under `serviceRoleSites`.

### A trigger of its own, production only — a deliberate step past "the existing cron"

The brief said the existing 15-minute cron. That invocation's 50-subrequest budget is already contended (#7dicq: the calendar
sweep and translations alternate because both do not fit). A refresh needs roughly 3 requests per table (read, write, record)
for 129 tables; inside the existing tick it would get whatever is left, which varies from nothing to a little, and it would
compete with stages that have already starved each other once. So production has a **second trigger**, `7,22,37,52 * * * *`
(`UAT_REFRESH_CRON`), offset from the first, whose invocation runs only the refresh with its own budget. Same Worker, same
cron mechanism; three cron triggers on the account against the free plan's five. Test and UAT do not get it (a test asserts
this). It skips the heartbeat: the progress table is its record, and the heartbeat check counts the main trigger's runs.

### UAT keeps its own logins, AND their roles, and its own host, Drive and Calendar

Measured 2026-12-14 (read-only): UAT's shelter `lanna` has **a different id** from production's `lanna`. A plain
clear-and-copy of `shelters` would leave everything UAT owns naming a shelter that no longer exists — its sign-ins' roles,
`uat.lannacare.org` itself, its Drive and Calendar connections. So:

- **`shelters` and `roles` are swapped whole in one transaction.** Inside it, every UAT-owned table with a shelter column
  (`NOT_COPIED[...].repoint`) is moved from UAT's old shelter to the copied shelter **with the same key**, and `user_roles` is
  moved from UAT's old role to the copied role with the same key, **or to the Admin role by its flag** (`is_admin`, so a shelter
  that names its Admin role differently still leaves UAT's Admin an Admin). Rows with no match are deleted, not left dangling.
- **`user_roles` is not copied.** Production's role assignments name production's logins, which UAT does not have; UAT keeps
  the assignments of its own logins.
- **`shelter_hosts` is kept and re-pointed, which is how #uatrf t3 is met**: UAT goes on answering at `uat.lannacare.org`, for
  the copied shelter, with no separate last step.
- **Drive and Calendar connections are kept and re-pointed**: their encryption is not bound to the shelter id
  (`drive-credentials-crypto.ts`), so moving the row is safe. Whether UAT's Drive can open the file ids the copied rows name is
  #uatrf t4, still open.

**Proven on dev, in a transaction that was rolled back** (every shelter and every role given a new id, as production's will
have): 45 host rows, 181 role assignments and the Drive connection all re-pointed, **0 left naming a missing row**; contacts
written with **0 live emails**; a `general_bills` page written with the stand-in login. Counts before and after were identical.

### Columns that name a production login

`worker/uat-refresh-plan.mjs` lists every one (`logins`). **`null`** where the column allows it (most `created_by`,
`archived_by`, `*_approval_by`); **`stand-in`** where it cannot be empty (`general_bills.added_by`, `bills_inbox.taken_by` and
six more): set to **UAT's Admin login**, and the table refuses if UAT has none; **`drop-row`** for the three assignee tables
(`maintenance_assignees`, `recurring_job_assignees`, `recurring_job_occurrence_assignees`), where the login IS what the row
records: no production login exists in UAT, so they are cleared and nothing is carried.

### Not copied, beyond the specification's list

The specification's list, plus: `user_roles` (above), `shelter_hosts` and `shelter_host_holds` (UAT's own), `write_requests`
and `assistant_actions` (logs keyed by a production login), `retention_runs` and `trial_export_log` (the platform's own
records). The reason for each is in the constant.

### The coverage check reads the migrations, and a run re-checks UAT's live schema

The owed check is two layers. **CI:** `scripts/check-uat-refresh-coverage.test.mjs` replays every migration through
`scripts/lib/schema-from-migrations.mjs` and fails when a table is neither copied nor not copied, a key/login/scrub column does
not exist, a parent comes after its child, a login column has no rule, or a UAT-owned shelter column is not re-pointed. The
reader agrees with dev's real catalogue **table for table**; it unwraps DO blocks and the tenancy migrations'
`foreach … execute format('alter table …')` loops, and carries 0172's and 0063's dynamic DDL written out by hand
(`DYNAMIC_DDL`). It still misses the `labels` columns added by a different loop shape; nothing it checks names them.
**Each run:** the first tick reads UAT's `information_schema` and refuses on any unlisted table or missing column, and every page
refuses if production's rows lack a scrub column.

### The refusal, as built

A scrubbed batch refuses unless every scrubbed value is null, the exact placeholder, or the exact
`scrubbed+<table>-<key>@example.invalid` form, and no free-text column still matches an email or a nine-digit run. "The scrub
ran before the write" is structural: `writeSql` will not take rows that did not come out of `prepareRows`.

## Found, not fixed

- **CPU.** The Workers free plan's 10 ms CPU limit is enforced loosely (`2026-11-21-worker-cpu-measured-on-uat.md`); a tick that
  parses and scrubs fifteen pages of 250 rows may exceed it. Pages are kept at 250 for that reason. Unmeasured until a real run
  (the new task on #uatrf).
- **A UAT insert can still refuse** on a constraint dev's data never exercises. The run then stops at that table with the
  database's own message on the console. That reading is the new task on #uatrf.
- **Cancel during a tick** takes effect at the next tick (the tick reads the run's state once, at its start).

## Controls and what they ask

| Control | Its action asks | Drawn when |
| --- | --- | --- |
| Start a refresh | `product_admin_start_uat_refresh()`: product administrator + aal2 | product admin with aal2, and no run live |
| Stop this refresh | `product_admin_cancel_uat_refresh(id)`: product administrator + aal2 | product admin with aal2, and a run live |
| (the page itself) | `product_admin_uat_refresh_runs` / `_tables`: product administrator | product admin; anyone else gets not-found |

Outside the card system by Lutan's decision of 2026-11-18 (the product administrators' list); no card added.
