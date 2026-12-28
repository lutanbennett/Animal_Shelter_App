# Three names unique per shelter (#unqsh t1, 2026-12-28)

`0656` leads three rules with `shelter_id`: `diet_types (shelter_id, name)`, the live community place name
`(shelter_id, lower(btrim(name)))`, and the primary key of `merch_exchange_rates (shelter_id, currency)`.

- Each new rule is weaker than the old one and `shelter_id` is NOT NULL on all three, so no existing row can break it,
  on any database. Dev at the time: 8 diet types, 1 place, 5 rates, one shelter.
- The only code that keyed on the old rule is the UAT refresh plan (`worker/uat-refresh-plan.mjs`), which pages rows by
  primary key; it now uses `shelter_id, currency`. No `onConflict` or name lookup relied on global uniqueness: the
  merch actions and pages read and write under row security, and checkout already filters by shelter.
- Production gets `0656` from the release, before the deploy (the changed refresh plan is harmless either way).
  Check with `node scripts/apply-migrations.mjs --status --env production`.
- Proof: `supabase/harness/unqsh_names_per_shelter.sql` (two shelters, rolled back). It runs as the database owner, so
  it proves the index rules and nothing about anon.
