# Awaiting a document: index attachments by owner (#awdoc t1, migration 0689)

Timed again after 0687 took clinic visits out of `records_awaiting_document`. Still slow for what it does, so one
migration of two plain indexes. No rule, view or policy changed.

## Cause

The view is `security_invoker`, so each "has a file" test (`not exists … attachments …`) reads `attachments` under its
row rules. Postgres must check those rules **before** the view's own `owner_type = 'bill'` test, because equality on an
enum is not leakproof (`enum_eq`, `proleakproof = false`). So every attachment in the shelter went through
`vet_may_see_attachment()`, `may_see_bill_card()` and the rest, once for the bill branch and once for the blood test
branch: about 100 ms each on dev, with only ~220 attachments. That cost grows with the attachment count, and production
has far more. Equality on a uuid **is** leakproof, so an index led by `owner_id` lets the database find a record's own
files first and check the rules on those only.

- `attachments_owner_id_idx (owner_id)`: the blood test branch now probes per test (116 ms → about 20 ms).
- `attachments_bill_file_idx (owner_id) where owner_type = 'bill' and purpose = 'bill'`: the bill branch keeps a hash
  anti join, and now builds it from a small index scan rather than checking every attachment (96 ms → about 9 ms).

## Timings (dev, signed in as a live Admin through `request.jwt.claims`, the page's own query with `count(*) over()`)

| | Query execution | Machine load |
|---|---|---|
| Before (3 runs) | 308, 306, 335 ms | CPU 100% (sibling streams building) |
| Indexes inside a rolled-back transaction | 150, 175, 307 ms | busy, same |
| After, applied (3 runs) | 123, 120, 120 ms | CPU 44% |
| `records_awaiting_document_counts`, after | 120 ms | CPU 44% |

The before figures were taken under heavier load than the after ones, so the size of the gain is not exact. The plan
shows where it came from: the two attachment scans fell from about 100 ms each to about 10 to 20 ms.
What is left (about 120 ms) is spread across the bills and bill_lines row rules, with no single hotspot.

Page, `next dev` on port 3001, a login holding only `bills`, `scripts/time-pages.mjs`, after: first byte 1.29 to 1.53 s
(median 1.46 s), CPU 7 to 29%, no build running. Before, from the earlier run with a card that reads no rows: 1.49 s
median, with a build running. On `next dev` the page figure is mostly round trips (about 150 ms each) and the app
frame, so it cannot show a 190 ms query gain clearly. Not re-timed on the test site.

## For the planner: the production read

Dev has far fewer rows. To confirm on production (read only), run as a live Admin of the shelter:

```sql
begin; set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', '<a live admin user id>', 'role', 'authenticated')::text, true);
select set_config('request.headers', json_build_object('x-shelter-id', '<shelter id>')::text, true);
explain (analyze, buffers)
select record_type, record_id, record_date, amount, resident_id, subject, count(*) over()
  from records_awaiting_document order by record_date nulls first, record_id limit 50;
rollback;
```

Before 0689 reaches production, the two `Seq Scan on attachments` nodes show the cost. After, they should be index scans.
