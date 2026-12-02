# Removing a test shelter's `audit_log` rows: no route exists that leaves the guard untouched (#tstrm)

**Status: a FINDING, not a build. No migration was written.** Lutan ruled on 2026-12-02 that the four `audit_log` rows of our
own test shelters may go. He ruled on *whether*, not on *how*, and the brief for this stream forbids any route that weakens
the append-only guard. After reading the guard, every route I can find either weakens it or does not delete the rows.

## What the guard is (read from `0121_audit_log.sql`, nothing since touches it)

- `audit_log_no_update_delete`: `before update or delete ... for each row`, running `audit_log_refuse_change()`, whose whole
  body is an unconditional `raise exception 'audit_log is append-only: % is not allowed'`. Plus a statement-level truncate trigger.
- INSERT/UPDATE/DELETE/TRUNCATE revoked from every API role. `check-audit-log.mjs` asserts the function's privileges.
- `git log` and `grep` show no later migration alters the function or the triggers.

## Routes considered

| Route | Result |
|---|---|
| Disable or drop the trigger, `session_replication_role`, a setting the trigger reads | **Forbidden** by the brief and `CLAUDE.md`. |
| `ON DELETE CASCADE` from `shelters` to `audit_log` | Cascaded deletes fire the row trigger, which raises. Does not work. |
| `ON DELETE SET NULL`, or re-homing the rows to another shelter | An UPDATE: the trigger refuses it. |
| A definer function that deletes the rows | The trigger still fires and raises; it only works if the function also disables the trigger. Forbidden. |
| **Edit `audit_log_refuse_change()` so it refuses unless `old.shelter_id` is provably a removable scaffold shelter** (a pure predicate over database state, no flag the caller can set) | **Works, and is the narrowest deletion route there is. It is still a change to the guard's body**: for one class of row it stops refusing. The brief names "a wider `when` clause" as forbidden, and this is the same effect in another place. I did not build it. |
| Drop the foreign key `audit_log.shelter_id -> shelters(id)` so the shelter row can go while its audit rows stay as orphan history | Touches the guard not at all, but **deletes nothing**, so it does not do what he ruled, applies to every shelter, and breaks the catalogue rule that all 114 `shelter_id` tables carry that foreign key. |

## The shape I would build if Lutan approves touching the guard function

His answer to give, in one word: *"yes, narrow the guard's function for scaffold shelters"*, or *"no, keep them archived"*.

**The condition** (all checked inside the database, in the trigger function, from stored rows, never from a caller):
the shelter is archived; `is_trial` is false and `trial_started_at` is null; and **every** `audit_log` row for it has a null actor
and a `table_name` in the set a shelter's seeding writes (`public_stat_switches`); and it holds no `user_roles`, residents,
contacts or any other audited record. "Archived" alone is not enough, because a real shelter that left is archived too: it
would fail on its human-actor audit rows and its resident/contact history. A `#sndpt` trial shelter fails on the trial flags
and on its sample residents' audit rows. The removal itself stays in `remove-shelter.mjs --clear` (one transaction, as already
proven), taught to stop refusing `audit_log` only when that condition holds; the other guard checks and the two refusals stay.

**Proof it would need on dev:** a fixture clears and goes; a fixture with a human-actor audit row is refused by name; a plain
`delete from audit_log` on an ordinary row still raises `audit_log is append-only`; per-table counts for every other shelter
identical before and after; the harness sets `request.jwt.claims` with `role=anon` (2026-11-22-scoping-harness-claims.md).

## Production hand-over

Nothing was run against production. Until a route is chosen the steps in `2026-12-02-test-shelters-removable.md` still refuse
at `audit_log`, correctly. The second test shelter's key still comes off the production console's own list and is not guessed.
