# The two public forms send the acting shelter (#pubfm t1, t2)

**Found:** 2026-12-19, PR #2538 saw a null `shelter_id` on dev; the planner traced it to the code.

## What was wrong
`reportAnAnimal` and `signUpForDrive` each built their own signed-out Supabase client with auth options only. No
`x-shelter-id` header went out, so the column default (`0390`, `current_shelter_id()`, which reads only that header) gave
null, and `0397` made the column NOT NULL. The sterilisation form's first read (`loadSiteContent`) used the same client.

## What changed
- `src/lib/supabase/public-client.ts`: `createPublicFormClient()`. Still the anon role on purpose (a signed-in person gets
  what a visitor gets), now stamped with `actingShelterId()`. Returns `null` with no shelter.
- Both actions refuse plainly (the generic "something went wrong" message, no new wording) when it is null. Never a default
  shelter. In the report form the check is before the photo is stored, so a refusal leaves no orphan photo. The photo rule
  of #2538 (a report is never lost over its photo) is untouched.
- Guard: `scripts/public-forms-shelter.test.mjs` (runs in `npm test`). It reads the APP's code, not a script's own request:
  both forms must use the helper and refuse on null, nothing under `src/app/services` may import supabase-js, the helper
  must set the header, and the report form must check the shelter before `storeReportPhoto`. Shown failing on the old
  actions (2 of 4 fail) and passing on the new.

## Other hand-built clients (deliverable 5)
Searched `src/` and `worker/` for `@supabase/supabase-js` clients being constructed: only `account/password/actions.ts`
(password check, writes no tenant row) and `lib/supabase/admin.ts` (service role, trusted, its callers filter by shelter).
Nothing else is the same fault.

## Proof on dev (made-up details, `@example.invalid`)
Signed out, headless Chrome against `next dev` with `DEV_SHELTER_ID`:
- Report without a photo: "Thank you" shown; row read back with `shelter_id` = the dev shelter, `photo_path` null.
- Report with a photo: same, `photo_path` = `<id>.jpg`.
- Sterilisation sign-up to an open drive of capacity 1: "Thank you" shown; row read back with the dev shelter.
- A second sign-up to the now full drive, sent as anon with the header: refused `desexing_drive_full` (the database limit
  still works with a shelter set). Open drive and capacity were exercised; the three-per-phone/email and 60-an-hour limits
  were not separately driven.
- The test rows and drive were deleted afterwards. The staff Animal reports screen was not looked at.
- NOT done: the "before" reproduction in a browser. The old failure is from PR #2538's dev run and the planner's trace.
- The sterilisation page needs a drive whose text is approved (`text_approval = public_ok`) to show a sign-up button.

## t3 (the planner's, left open): were any lost on production?
A refused submission stores no row, so counts can only show a gap, not size it. Read-only, counts by date, no personal data:

```sql
select 'animal_reports' as t, created_at::date as day, count(*) from animal_reports group by 2
union all
select 'desexing_drive_signups', created_at::date, count(*) from desexing_drive_signups group by 2
order by 1, 2 desc limit 120;
```
A run of days with zero rows after the form went live, where there were some before, suggests loss. Worker logs for POSTs to
`/services/report-animal` and `/services/sterilisation` are the only other trace.
