# The bulk resident loader names its shelter and its person

2026-12-30, `#ldres`. Follows `2026-10-05-bulk-resident-loader.md`.

`scripts/load-residents.mjs` stopped working after two later changes: diets became the `diets` table (0239, per shelter
since 0389), and `record_intake()` began asking `has_permission('resident.register')` of a signed-in person and taking
the shelter from the `x-shelter-id` header.

- `--shelter <key|id>` is required. It wins over `DEV_SHELTER_ID` / `SHELTER_ID` in the environment file, so the load
  goes where the command says. Zones, enclosures, diets, name clashes and near-duplicates are read for that shelter only.
- `--as <email>` is required. Inside its transaction the script sets the header (`scriptShelterHeaders`) and the person's
  claims with role `authenticated`, so the card check and the per-shelter policies apply as they would in the app. A
  person without the card in that shelter is refused. Rows are now recorded as that person's (they were `created_by`
  null before).
- The standard diet is `diets.is_standard` for the shelter; `--diet` and the `diet` column name a row of `diets`.

Rejected: picking a person automatically (it would put someone's name on rows they never saw), and inserting rows
directly (the point of the script is that a resident arrives exactly as the intake form makes one).
