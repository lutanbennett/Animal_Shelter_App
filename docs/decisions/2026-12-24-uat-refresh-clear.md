# Clear the UAT refresh history (#uatch t1, migration 0621)

Lutan, 2026-12-23: no way to clear the refresh history. Agreed: clearing always keeps a queued or running refresh and the most recent one, so a clear normally leaves one line; no automatic limit; it removes the log only and never touches UAT's data.

## What shipped

`public.product_admin_clear_uat_refresh_history()` returns integer (runs deleted). Deletes runs in state `done`, `failed`, `cancelled` except the newest run (`created_at desc, id desc`). Queued and running runs are never matched. Table rows go with their run (`on delete cascade`, 0538). Security definer, `search_path = ''`.

Same gate as Start and Stop (0538): `is_product_admin()` and `aal2`, 42501 otherwise. The platform console sits outside the card system (decision of 2026-11-18); no new coded rule. Execute is granted to `authenticated` and `service_role` only.

Why the newest is kept: the screen shows when UAT was last refreshed, and `product_admin_continue_uat_refresh()` (0569) resumes a failed run from its own table rows.

Proof: `supabase/harness/uat_refresh_clear.sql` (rolls back; non-admin and aal1 refused; running row and newest survive; three older rows and their table rows go).

## Specification for t2 (the button, a later stream)

- Call `supabase.rpc("product_admin_clear_uat_refresh_history")` from a server action in `src/app/platform/uat-refresh/actions.ts`, signed in as the user, like Start and Stop. No arguments. Returns the number of runs deleted.
- Drawn only when the second step (aal2) is done, as Start and Stop are, and only when there is something to clear: more than one run in the list, or any non-newest finished run. Ask "are you sure" first. `revalidatePath("/platform/uat-refresh")` after.
- Activity asked: none from the card system; the database asks `is_product_admin()` and aal2, which is what the screen's own actions rely on.
- Note the screen lists only the 10 newest, so "nothing to clear" must be decided from a count, not the list.
