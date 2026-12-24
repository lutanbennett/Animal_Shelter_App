# Report explorer: blood tests as the fourth subject (#xprpt t5)

Lutan chose the subject on 2026-12-24. Migration `0624` adds one branch to `explorer_base` and `explorer_rowset` (bodies copied from 0618; nothing later redefined them).

**The approved list for `blood_tests`:**
- Card asked first: `medical.blood_tests` (read), 42501 naming it. No new card.
- Metric: `tests` (a count; one row per blood test).
- Dimensions and filter fields: `panel` (the test type's name), `species` (the resident's), `doctor` (the doctor on the clinic visit the test is linked to, `(none)` if unlinked).
- Bucketed on `blood_tests.date`. Anything else raises 22023.
- Drawer rows link to `/residents/<id>/blood-tests`, shown only to a login holding `resident.record` read.

Proof: `supabase/harness/report_explorer_blood_tests.sql` (rolled back; says it proves nothing about anon).
#xprpt t5 stays open ("more subjects, one at a time").
