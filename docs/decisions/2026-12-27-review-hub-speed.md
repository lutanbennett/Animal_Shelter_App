# Review hub and awaiting-document list: counted once, set-based (#bslow t4, t5)

Migration 0643. Test (dev) database, 2026-12-27, EXPLAIN ANALYZE, read-only:

| | before | after |
|---|---|---|
| `select count(*) from records_awaiting_document` | 2,969 ms | 12 ms |
| `private.waiting_counts_for(shelter)` | 8,219 ms | 79 ms |

Cause: the view called `record_file_is_held()` (a card check plus a held-files lookup) once per bill line, and `waiting_counts_for()` read the view three times.
Fix: `public.held_record_keys()` (security definer, same card gate and shelter test as `record_file_is_held()`) returns the unfiled held files once; the view joins to it. `waiting_counts_for()` reads the view once into a CTE.
Same view columns and grants; same rows: 1,185 rows and the same md5 of (record_type, record_id) before and after on dev.
Limit: dev holds 0 unfiled held files, so the held-file branch is proven by reading the SQL, not by data.
`record_file_is_held()` stays (other callers).
