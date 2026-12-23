# 2026-12-23 — The 14 UNDIAGNOSED harnesses, told apart (`#wrtst` t6)

Twelve were stale and are restated and passing; two share one real fault and stay on `STALE.json` with the fault named. Nothing was loosened: each restated harness asserts the behaviour it was written for, against today's schema. Run against the test database, each in its own begin/rollback.

| Harness | Verdict | Error before | Evidence |
|---|---|---|---|
| 0520_bills_correct_and_void | stale, restated | FK: `bills.general` not in `permission_activities` | 0551 dropped `general_bills` and retired `bills.general`; the rules now sit on `bills` (0526: `bills.all` + `bills.correct`, column grant on `correction_reason` and the void columns only, so the amount is no longer editable here) |
| 0523_supplier_kinds | stale, restated | `bill_kinds.vat_rule` null | 0526 made `vat_rule` NOT NULL |
| 0526_one_bill_path | stale, restated | vet-supplier medication VAT wrong | vet-ness is `suppliers.is_vet` (read by `save_bill`), not "holds the vet_appointment kind" |
| 0328_website_statistic_switches | stale, restated | figure not public while on | `impact_baselines` is per-shelter and empty on test; the public views answer for one shelter, so the harness now sets anon claims and one shelter header |
| 0335_suppliers | stale, restated; two halves retired | no admin login on dev | it hunted live logins; now makes its own. Back-fill from Vendor contacts and the `stock_deliveries.supplier_contact_id` re-key are retired: both columns are gone |
| 0387_roles_unique_keys | stale, restated | expected one null-shelter Admin | `roles.shelter_id` is NOT NULL, a stronger guarantee; the harness now asserts the refusal |
| 0433_my_shelters | stale, restated | an additional role needs a live main role | 0443 one main role per shelter; the second role is now main in its own shelter |
| platform_content | stale, restated | a seeded row has no Thai | the `spending` page is entered later with placeholder English, and photo slots have empty text; 0477 made the console save ignore `th`, so the new-page check reads `en` |
| platform_content_translations | stale, restated | public view lacks the approved text | the view's shape is `{column: {lang: text}}` |
| shelter_trial_flag | stale, restated | 8 other functions read `is_trial` | later operator tooling reads it as a safety or host-reservation guard, never access; named and allowed, any other reader still fails |
| trial_retire | stale, restated | 3 other functions read `is_trial` | same: `product_admin_unmap_host`, `shelter_hosts_hold`, `trial_wipe_check` |
| trial_sample_rows | stale, restated | 5 functions read the registry | 0485 made the wipe press read it on purpose; the harness now asserts the exact set, none open to anon, and a card-less login refused |
| **seed_new_shelter** | **REAL FAULT** | site_pages 0 <> 8 | see below |
| **product_admin_setup_state** | **REAL FAULT** | new shelter shows a later step done / not seeded | same fault; also a new shelter has a host of its own since 0502 (not a fault) |

## The real fault

`product_admin_create_shelter` no longer calls `seed_shelter_defaults`. 0419 added the call (the 0416 decision, point 1, says creation seeds so it stays atomic); 0421 then rebuilt the function from 0414's body ("to undo: re-apply 0414's") and dropped it, and 0437 and 0502 carried that forward. A shelter made on the console arrives empty and needs the Seed defaults press (`seedShelterDefaults`). Fifteen shelters on test lack `site_content`. The two harnesses now assert the intended behaviour and fail with `REAL FAULT`; both entries stay in `STALE.json` with the fault named. The rest of each file was proven to pass when the seed is applied by the press (bill kinds are now 17, not 14, since 0526; the receipt series is correctable until a receipt exists, 0462; the email lookup compares exactly and takes underscores, 0418). **Fixing it is a migration, which this batch does not carry: for the planner to file.**

## Not this stream's

Six harnesses fail that are not on `STALE.json` and were not touched: 0512_views_expose_labels (`zones.name_th` dropped by 0600), 0586_held_bill_photos, mulng_t8_languages, organisation_clinic_switch (`suppliers.is_clinic` gone), rvhub_waiting_counts, translation_counts. Same family of cause; for the planner to file.
