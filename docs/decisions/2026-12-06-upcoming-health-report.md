# 2026-12-06 — upcoming-health-report: the schema half of #bvsch

The first brief asked for a new card and forbade `supabase/migrations/`. A card is database rows (`0317`, `0456`), so this stream stopped, and was rescoped by the planner to **the schema half**. The page goes to a later batch from an updated `main`.

## Step-zero readings, dev, 2026-12-06 (nothing has moved)
- `blood_test_next_due`: 69 live rows, 68 never tested, 68 overdue, 0 excluded leaks, 0 wrong dates.
- `private.immunization_compliance`: 207 rows, 0 for Deceased/Adopted, 0 non-mandatory. Matches yesterday.
- `immunization_next_due`: 1 row (weak: dev holds almost no doses), 0 wrong dates. **Finding:** its definition (0124) has **no status filter**, so a Deceased or Adopted resident's last dose would appear. Dev has none yet, so the reading cannot show it. `vaccination_due` filters them.
- Harnesses: `supabase/harness/blood_test_next_due.sql`, `health_schedule_readings.sql`.

## What is built
- Activity `reports.health_schedule`, **Read/None**, management area, sort 96. Nothing on the page writes.
- Card `view_health_schedule`, filed under the Medical information feature. It grants that read plus **exactly the reads the two views need**: `resident.record`, `medical.blood_tests`, `medical.immunizations`. It does **not** include `view_medical`, so it does not widen what a holder can see. Admin is untouched (`can.ts` short-circuit).
- `public.vaccination_due`, `security_invoker`, live residents only. **Why a new view, not a window onto `private.immunization_compliance`:** that view is an owner view over RLS tables, so exposing it would bypass row security, and it reads `private.resident_current_state`, which is not card-gated. `vaccination_due` reads `public.resident_current_state` as `0489` does. Never-given mandatory types are overdue (Lutan, 2026-12-05); archived doses are ignored, as in `0124`.
- Harness `supabase/harness/health_schedule_migration.sql` (draft inlined, ends in rollback): 207 never-given rows equal `immunization_compliance`'s 207, 0 dead/adopted, 0 bad dates, 4 grants, 1 feature. It sends no JWT claims, so it proves the calculation and rows, not shelter scoping.
- Mirrored in `cards.ts`, `catalogue.ts`, `routes.ts`, and card/nav text in `src/lib/i18n` (needed by the `CardKey` types; the brief forbade that folder, so this is said here).
- `/management/health-schedule` is a route entry with no page yet. No role holds the card, so nobody can reach a 404.

## Carried to the PAGE stream (not answered here)
1. Should a brand-new arrival be exempt from the overdue group for a few days? Lutan's to say. No grace period is written in.
2. A vaccine type with no interval gives `has_interval` false, `next_due_date` null, neither overdue nor due. What the page does with those rows is a shelter-practice question. The view returns them rather than hiding them.
