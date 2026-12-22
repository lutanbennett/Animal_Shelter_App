# One vet flag: `suppliers.is_vet` survives, `is_clinic` is gone (`#vetfl`, migration 0601)

Lutan, 2026-12-22: *"there is no difference between a vet and a clinic"* and *"there only should be one"*. The UAT bills rehearsal
gave four vet clinics no visit because their suppliers had `is_vet` and not `is_clinic`.

- **Survivor: `is_vet`.** It is the one the Suppliers screen ticks, so it is the one a person can actually set. 0601 first sets it
  for every supplier that had `is_clinic` (the union: dev had 6 clinic-only, 0 vet-only, so nobody lost a flag).
- **Catalogue sweep on dev (not grep):** 4 functions (`suppliers_clinic_details_follow`, `suppliers_clinic_column_guard`,
  `remove_clinic`; `save_bill` matched only on `is_vet` and needed no change), 3 policies (`suppliers_select/insert/update_perm`),
  1 trigger, 1 unique index (`suppliers_id_shelter_clinic_key`), and **3 composite foreign keys** (`clinic_visits`,
  `bulk_appointments`, `doctor_clinics`, each `(clinic_id, shelter_id, clinic_flag)`) that a grep for the column would not have
  shown. All repointed to `is_vet`; the index became `suppliers_id_shelter_vet_key`; the column was dropped.
- **Cards unchanged:** each policy still resolves through `has_permission()`; only the flag in the `and` changed.
- **Consequence to know:** `remove_clinic` now clears `is_vet`, so removing a clinic also stops its medicine being VAT-rated. Under
  one flag that is the same statement. A vet still holding visits cannot be unticked (the foreign key refuses), as before.
- **Every vet gets a clinic-details row** (0601 backfills; the trigger now follows `is_vet`).
- **Readers repointed:** the clinics, clinic-visit, triage and doctors pages, admin security, calendar import, assistant data,
  `management/clinics/actions.ts`, the suppliers table, `scripts/load-bills.mjs`, `scripts/lib/bills-visits.mjs`,
  `scripts/upload-blood-work.mjs`.
- **Proved on dev:** a supplier created with only "Is a vet" ticked appears in the New visit clinic list and on `/clinics`.
- **Action controls on pages touched:** none added or changed; the suppliers form's Is-a-vet box and Add button are drawn under
  `suppliers.directory` as before. Found, not fixed: none.
- Older migrations 0167-0273 mention `is_clinic_login` (a different thing, on logins) and were left alone.
