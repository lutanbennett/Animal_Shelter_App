# A clinic visit: who gave the care and where it happened (#cvopt, schema)

- `clinic_visits.on_site` (the name `#orgcl`'s design uses) records where; `clinic_id` records who. Independent.
- Lutan, 2026-12-12: at least one of the two. Enforced by `clinic_visits_clinic_or_on_site`, so no script or importer can
  write neither. Blank clinic + ticked is finished data and must never be reported as missing.
- Not in the brief, found while reading: `schedule_bulk_appointments` had no way to set the column, so the constraint
  would have refused every booking without a clinic. The same migration adds `p_on_site boolean default false`.
- Not a place on a visit (property, address): that is `#orgcl`'s.
- The brief expected every existing row to pass. Dev did not: the trial sample set (`trial_seed_sample_core`, 0468) writes
  visits with no clinic, so the constraint would also have broken creating a trial shelter. The migration marks the
  registered sample visits on site and replaces the seeder. Any other row with neither fails the migration on purpose.
- Three rollback harnesses inserted a visit with no clinic; they now send `on_site = true`.
