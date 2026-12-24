# Both document loaders failed on any animal they recognised

**2026-12-24, found on the first real production run of `/load-visit-docs` (#vdocl t2).**

- **The lookups of an animal's visits still joined `clinics`**, which `0564` dropped. Yesterday's repair (#vdocl t3)
  moved the *list of clinics* to `suppliers` and missed the four *visit* queries. They only run once a name has matched
  an animal, so a lookup for an unknown name looked healthy. `clinic_visits.clinic_id` is a `suppliers.id`, so the join
  moves across unchanged. It does not filter on `is_vet`: an old visit keeps its clinic's name if the flag changes.
- **`upload-blood-work.mjs` called `matchVisit` without importing it.** Commit `41646635c` added the call. The first
  fault stopped the script earlier, so nobody saw this one.
- **Prove a lookup with an animal that exists and has a visit on that day.** Both faults were invisible to anything less.
- **Found, not fixed:** `no-undef` over `scripts/` also names `SHELTER` in `scripts/check-donation-receipts-schema.mjs`
  (lines 94 and 104). About twenty `scripts/check-*.mjs` harnesses still insert into `clinics`.
