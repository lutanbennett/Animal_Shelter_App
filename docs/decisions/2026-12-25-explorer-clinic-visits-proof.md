# Report explorer: seeded proof for the clinic visits subject (#xprpt t5)

Step zero found the subject already built: `clinic_visits` has been in `explorer_base` and `explorer_rowset` since 0618 (asks `medical.visits`, read; metric `visits`; dimensions status, doctor, species), and `docs/decisions/2026-12-24-report-explorer-schema.md` recorded that only card refusal was proved and a seeded proof "belongs with t2". No migration, no code change.

This PR adds only `supabase/harness/report_explorer_clinic_visits.sql` (rolled back). It seeds three visits in range, one archived and one 400 days old, and proves: a login holding only an unrelated card (`resident.record`) is refused with 42501 naming `medical.visits`; with that card the total and the drawer rows are 3, equal to a plain count (archived and out-of-range rows excluded); an off-list dimension, metric and filter field each raise 22023.

Not done: a clinic or visit-type dimension (none exists today), and a driven-browser check that the subject is offered in the picker. Callers are authenticated; the harness proves nothing about anon. #xprpt t5 stays open.
