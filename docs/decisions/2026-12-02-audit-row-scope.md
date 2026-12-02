# A test shelter's audit rows may go, by a guard that still refuses everything else (#tstrm, migration 0463)

**Lutan, 2026-12-02:** the four `audit_log` rows of our own test shelters may go ("Yes, remove them"). Asked how, once it was
clear no route existed that left the guard function untouched (the first version of this file was that finding, PR #1998): *"yes
narrow it"*. So the guard function is narrowed, for one provable class of shelter, and nothing else about the guard changes.

## What blocked removal, table by table

Unchanged from `2026-12-02-test-shelters-removable.md`: on production `test123` held `bill_kinds` 14, `retention_runs` 11,
`frequency` 10, `site_pages` 8, `translations` 8, `audit_log` 4, `public_stat_switches` 4, `site_content` 1. Only `audit_log` was
a wall; `public_stat_switches` is audited, so deleting it writes new audit rows for the shelter.

## What changed (0463) and what did not

- **Not touched:** the triggers `audit_log_no_update_delete` and `audit_log_no_truncate` (not dropped, disabled, recreated or
  given a `when`), the revokes, `record_audit()`, every policy. UPDATE and TRUNCATE are refused for everyone, as before.
- **Changed:** the body of `audit_log_refuse_change()`. For a ROW-level DELETE it returns instead of raising only when
  `audit_scaffold_shelter(old.shelter_id)` is true. There is no flag, setting or role that switches it on: the predicate reads
  stored rows only. DELETE is still revoked from every API role, so only the table owner (the migration runner and the
  Management API) can reach it at all.

## The condition, and why a real shelter cannot meet it

`audit_scaffold_shelter(shelter)` is true only when **all** hold, read inside the database:
1. the shelter is **archived**, **not a trial** (`is_trial` false, `trial_started_at` null) and not `lanna`;
2. **no login holds a role in it** (`user_roles` empty for it);
3. **every** `audit_log` row for it has a **null actor** and comes from **`public_stat_switches`** (what a shelter's seeding
   writes, no person involved).

"Archived" alone is not enough, which is why 3 is the real test: a real shelter that left has resident, contact and medical
history written by people, so it fails 3 (and 2). **A `#sndpt` trial shelter fails 1**, and its sample residents fail 3. The one
thing that can pass is a shelter in which no person ever did anything, archived: its audit rows are the seeding's own and
record no history. If it later gains a login, a person's edit or any other audited table, it stops qualifying.

## Why the clearing lives in the existing tool

`remove-shelter.mjs` already owns the refusal and reads every `shelter_id` table from the catalogue. With `--clear` it asks
the database `audit_scaffold_shelter()`; if true it deletes the other tables first (retry loop as before), then the shelter's
audit rows last (including those its own deletes of audited tables just wrote), then the shelter, all in one transaction. If
false it refuses naming `audit_log` in words a person reads. A second script would be a second list to keep in step.

## Proof on dev (2026-12-02, fixtures built by inserting the shelter and its `public_stat_switches` and `frequency` rows)

| Fixture | Condition | `--clear --apply` |
|---|---|---|
| `tstrm-scaf-ok`: archived, 4 stat-switch + 3 frequency rows, 4 automatic audit rows | met | dry run exit 0; apply: "Cleared 11 rows in 3 tables and deleted … Rows left with that id: 0", audit rows left 0 |
| `tstrm-scaf-human`: same, plus one audit row with a person as actor | fails 3 | REFUSED by name (audit_log 5), nothing changed |
| `tstrm-scaf-open`: same, not archived | fails 1 | REFUSED by name, nothing changed |
| `tstrm-scaf-trial`: same, archived trial | fails 1 | REFUSED by name, nothing changed |

**The guard still bites** (owner connection, each `delete from audit_log where id = …` caught as `insufficient_privilege`):
an ordinary `lanna` row, a row of the human-actor fixture and a row of the open fixture all raised `audit_log is append-only:
DELETE is not allowed`; an UPDATE and a TRUNCATE also raised. `anon` and `authenticated` hold no DELETE on `audit_log` and no
EXECUTE on `audit_scaffold_shelter`.

**Nothing of another shelter changed:** per-table row counts for every shelter across all 115 `shelter_id` tables, before and
after the three refusals, were identical. Across the whole run the only differences were `user_roles` and `audit_log` rows for
`lanna` on dev, written by other streams' dev sign-ins (their last audit row is a `user_roles` INSERT with a null actor, seconds
before I measured); none of my fixtures' rows, and no step of mine, touches `lanna`.  The clear fixture's four audit rows are gone (0 left with its id).

**Harness caveat (CLAUDE.md, scoping harnesses):** these ran through the Management API, which sends no claims, so they prove
nothing about `anon`. They do not need to: the deletion is not gated by RLS but by the trigger, and the revokes were read directly.
`scripts/check-audit-log.mjs` fails on this branch at its setup (I did not run it on `main`): its own setup inserts a `roles` row without the
`shelter_id` the table has required since the tenancy work, before it reaches any audit assertion. Not caused by 0463; for the
planner to file.

## Production hand-over (nothing was run against production)

0463 must be applied to production first (the normal release; `node scripts/apply-migrations.mjs --env production`, run bare).
Until then `remove-shelter.mjs --clear` stops with a database error naming `audit_scaffold_shelter`.

1. Read the second test shelter's key off the production console's shelter list (tick **Show closed**). Do not guess it.
2. `node scripts/remove-shelter.mjs --env production test123 --clear`. Expect `audit_log: 4 (append-only history; this shelter is
   scaffolding, so it goes with it)` and "Dry run: every row above deletes cleanly…". If instead it says **REFUSED … audit_log**,
   production's `test123` is not what the dev fixture was (a login, or a person's audit row): stop and report, do not force it.
3. Only on that dry-run line: the same command with `--apply`. Expect "Cleared N rows in M tables and deleted "test123", in one
   transaction. Rows left with that id: 0."
4. Repeat 2 and 3 with the second shelter's key.

Each needs a bare exact-match allow rule in Lutan's user settings (see `2026-11-21-remove-one-shelter-script.md`).
`tstrm-audit-fixture` and the dev fixtures that were refused stay on dev, as the proof that the refusals work.
