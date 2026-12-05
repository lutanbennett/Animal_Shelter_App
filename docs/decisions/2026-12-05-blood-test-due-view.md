# 2026-12-05 — blood_test_next_due: the schema half of #bvsch

**Migration `0489_blood_test_due.sql`**, applied to dev (`qxkmhwybjggxvsfxsxbd`) on 2026-12-05. `-- consumer: none` is a
write-time claim; the `upcoming-health-report` stream is the consumer.

## The open question, answered
A resident with no blood test is **overdue**, with `next_due_date` null and `never_tested` true. This is Lutan's ruling,
2026-12-05: *"If an animal has never been tested or had a mandatory immunisation then it is classified as overdue."* It
replaces the earlier recommendation (count from intake, label "never tested"), which is not built. Dev data agrees it
matters: 68 of 69 live residents have never been tested.

## Specification for the report half
**Object:** `public.blood_test_next_due`, a view, `security_invoker = on`, computed at query time (a corrected interval
corrects every date). `select` granted to `authenticated` and `service_role` only.
One row = one **live** resident. Excluded: `current_status in ('Deceased','Adopted')`, the same rule as `immunization_compliance`.

| column | type | null? | meaning |
| --- | --- | --- | --- |
| resident_id | uuid | no | |
| resident_name | text | no | |
| interval_months | integer | no | `residents.blood_test_interval_months` (> 0) |
| last_tested | date | yes | latest `blood_tests.date`; null = never tested |
| next_due_date | date | yes | last_tested + interval; **null when never tested** |
| is_overdue | boolean | no | never tested, or next_due_date < current_date |
| never_tested | boolean | no | last_tested is null |

Expected query: overdue group first, `select * from blood_test_next_due where is_overdue order by never_tested desc, next_due_date`;
upcoming window: `where not is_overdue and next_due_date <= current_date + <N days> order by next_due_date`.
Vaccines: `immunization_next_due` (dated, `next_due_date` null where the type has no interval) for upcoming/overdue doses, and
`public.immunization_compliance` for mandatory types never given, which are overdue by the same ruling.
`blood_tests` has no `archived_at`, so every row counts. Access: the caller's RLS and the card-gated
`public.resident_current_state` decide visibility, so a login without the residents card sees no rows. The report page must
ask the same card the view does; it must not widen it.

## Readings of the two unread views (dev, 2026-12-05, harness `supabase/harness/blood_test_next_due.sql`)
- `immunization_next_due`: 1 row, 0 rows where next date differs from last dose + interval. Dev holds almost no dose data, so this is a weak reading.
- `private.immunization_compliance`: 207 rows, 0 for Deceased/Adopted residents, 0 for non-mandatory types. Behaves as its comment claims.
- `blood_test_next_due`: 69 live rows, 68 never tested, 68 overdue, 0 excluded residents leaked, 0 wrong dates.
The harness sends no JWT claims, so it proves the calculation only, not anon or shelter scoping.
