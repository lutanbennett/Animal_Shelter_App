# The picture permission check was slow because attachments had no index on the file id (#phorg t7, migration 0661)

**Decided by the stream, 2026-12-29.** Production, signed in: `drive_file_access()` averaged 2.3 s, but 0.2 s on its own.

## Cause (dev, measured)
`is_public_drive_file` and `can_see_drive_file` find a file in `attachments` by `drive_file_id`, which had no index. With 5,000 extra rows the check read
about 146 MB of buffer pages: a sequential scan running the row policies on every row, and `public_resident_cards` scanning the table once per resident
(15,239 buffers, 40 with the index). One check alone costs tens of milliseconds; a page asks for dozens at once and they queue for one small database CPU.

## Fix
`create index attachments_drive_file_idx on attachments (drive_file_id)`. An index only, so no answer can change. Sequential, 48 files, DB time per check:
about 20 to 30 ms before, 12 to 14 ms after. Over the REST API, 48 asked at once as a management login, 2,000 extra rows spread over residents,
rows committed for the run and then deleted, runs interleaved (PC load 88%; dev's compute is tiny and shared, so these are not production figures):

| Run | Average per check | All 48 done | Timed out (8 s statement limit) |
|---|---|---|---|
| without index | 39.3 s | 56.3 s | 28 of 48 |
| with index | 23.4 s | 28.3 s | 4 of 48 |
| without index | 36.7 s | 48.0 s | 28 of 48 |
| with index | 2.64 s | 4.2 s | 0 |

The first "with index" run probably queued behind the cancelled queries of the run before it (not proven). Times include the wait for a free API connection,
which is why they exceed the 8 s statement limit. Alone, one check took 0.25 to 0.4 s either way (mostly the network from this PC).

## Not done
- **Rewriting the two functions in plpgsql** (to keep plans between calls): measured, no gain (slightly slower), dropped.
- **Asking once per page** (the t7 wording). Each picture is its own request to `/api/photos`, so one ask per page needs either the page handing the
  route a saved answer (a second place deciding permission, and a withdrawn picture could still be served) or the server holding concurrent requests
  to send together (works only where one process serves them all, and 48 ids in one call still costs about 48 checks of database time). The index removes
  the main cost without either. If production's average is still over 0.3 s under a full page, this is the next thing to do.

## Proof the answer never changes
`node scripts/check-drive-file-access.mjs` passed before and after: every id, every role login, signed out, another shelter, zero disagreements. Before
the index it needed a retry because one query ran past the Management API's 60 s limit. `supabase/harness/0661_drive_file_index_harness.sql` fails if the index goes.

## Reading on production
Take `drive_file_access` calls and total time from `pg_stat_statements` just before the release and subtract them from the later reading (the table adds up since 2026-11-14).
