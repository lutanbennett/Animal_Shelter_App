# The keeping trial wipe becomes a console press (`#noscr`)

Lutan, 2026-12-02: *"So the goal is no scripts for a developer which would longer term remove the hazard."* This is the
`trial-wipe.mjs` piece of `#noscr`. Migration `0485`. Retire and convert were already presses (`0453`).

## What is a press, and what is not

**Only `--sample` (the shelter keeps the site) is a press.** `--all-but-sample` (reuse a sandpit) stays a script: 2026-11-30
decided *retire, never reuse*, and `2026-11-30-trial-sandpit-retire.md` says "do not use the reuse wipe". Building a press for
a path nobody is meant to take would add a button for a fallback.

## Hard question 1: the count confirmation

The script's guarantee is: dry run prints N, `--apply --confirm N` commits only if exactly N rows went. A button has no place
for that round trip, so it is **two presses**:

- `product_admin_count_trial_sample_wipe(shelter)` runs the whole delete in a sub-transaction, measures it, rolls it back
  (it raises a private `TW001` carrying the answer and catches it), and returns `{removed, by_table}`.
- `product_admin_wipe_trial_sample(shelter, expected)` runs the same delete and raises `TW003` unless exactly `expected` rows
  went, which rolls the whole call back. **If the shelter changed between the two presses the second one refuses and changes
  nothing**; the console then says so, drops the stale number, and the person counts again. A number is good for one press.

Both run the one routine, `trial_wipe_sample_run`, so the count and the wipe cannot differ. Proved on dev: the press counted 47
rows for `trial-9`, the script's own dry run counted 47.

## Hard question 2: the export guard

`--apply` refused without an export, and a database function cannot write an age-encrypted file. Not dropped, not left to
trust: **the guard became a record.** `scripts/shelter-export.mjs` inserts a row into `trial_export_log` once every file is on
disk; the wipe press refuses (`TW004`) unless that shelter has an **unused** row from the **last 24 hours**, and marks it used,
so one export covers one wipe. What this proves and does not: it proves an export was *completed* by the script, not that the
file is readable or still exists (`--prove` is for that). The console tells the person to run the export first.
The table's column is `subject_shelter_id` on purpose; a column called `shelter_id` makes a table per-shelter content to the
export, the wipes and the policy checks, and this is a log about a shelter. It is entered in the tenancy registry (`none`).

The export-as-its-own-press (`#noscr` lists it) can later write the same row, so this does not have to change when it lands.
**Not proved end to end:** dev currently has rows with a null `shelter_id` (e.g. `translations`), which makes
`shelter-export.mjs` refuse every shelter; the insert it now runs was proved by itself. That refusal is the export's existing
guard, not a change here.

## Things that went wrong on the way, worth keeping

- **Not owned by `rls_definer`**, unlike `0453`: `trial_sample_rows` has row security and no policy, and `rls_definer` does not
  bypass it, so a function it owned saw an empty registry and refused ("no recorded sample"). The functions stay owned by the
  migration role, which is what the script runs as. Every statement is scoped by `shelter_id = p_shelter`.
- **`create or replace` keeps the old owner**: dev needed the functions dropped before re-applying.
- **`search_path`**: `trial_wipe_sample_run` uses `public, pg_temp`, not `''`, because the delete fires triggers (e.g.
  `enforce_deceased_lock`) that call helpers unqualified and resolve them through the caller's search path.
- **The keep-and-clear line is copied** into `trial_wipe_kept_tables()`; `scripts/trial-wipe-line.test.mjs` fails if it differs
  from `KEEP_TABLES` plus `NEVER_WIPED`.

## Left for `#noscr`

Still scripts: `--all-but-sample`, `shelter-export.mjs` itself (the press only records it), and the rest of `#noscr`.
