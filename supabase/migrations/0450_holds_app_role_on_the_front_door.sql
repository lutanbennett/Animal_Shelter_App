-- consumer: src/lib/action-result.ts
--
-- NOTHING COULD BE SAVED ON THE PRODUCT FRONT DOOR (backlog #pfwrt; docs/decisions/2026-11-29-holds-app-role-on-the-front-door.md).
--
-- holds_app_role() is owned by rls_definer, which does not bypass RLS and is a member of `authenticated` (0375, on purpose:
-- "a later restrictive tenant policy still will" apply inside definer code). So the restrictive shelter_scope_select policies on
-- user_roles and roles (0392, TO anon, authenticated) apply inside it. On the product front door current_shelter_id() is NULL by
-- design (0448), so the login's own role rows are invisible to the function asking whether it has one, it answers false, and
-- claim_write_request() refuses every write with "this login is not in the app".
--
-- THE FIX IS DELIBERATELY NARROW.
--   * With a shelter in context, holds_app_role() is UNCHANGED: same body, same owner, same per-shelter answer.
--   * Only when current_shelter_id() is NULL does it ask private.holds_any_app_role(), which reads the CALLER'S OWN rows
--     (user_id = auth.uid()) in any shelter and returns ONE BOOLEAN. It returns no row, no shelter id, nothing about anyone else.
--   * rls_definer's membership of `authenticated` and every 0392 policy are untouched, so every other definer function
--     (has_permission, is_admin, my_permissions, ...) stays exactly as shelter-scoped as before.
--
-- WHY THE OWNER CHANGE IS SAFE. The helper must be owned by postgres (bypassrls) to see across shelters; that is the only way to
-- read past a restrictive policy. It lives in `private`, which the API does not expose, it is executable by rls_definer only (the
-- owner of holds_app_role), it takes no argument, and it can only ever describe auth.uid() itself. What it stops protecting: on a
-- host with no shelter, a login that holds a live role in SOME shelter may claim a write-request id. That grants nothing: every
-- write behind the claim still asks has_permission()/is_admin() (still shelter-scoped, so false with no shelter) or
-- is_product_admin(). It is the answer the function's own name already promises: "is this login in the app at all".
--
-- Re-runnable: create or replace, revoke/grant are idempotent.

create or replace function private.holds_any_app_role()
 returns boolean
 language sql
 stable security definer
 set search_path to ''
as $function$
  select exists (
    select 1
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
     where ur.user_id = (select auth.uid())
       and ur.archived_at is null
       and public.role_row_live(ur.starts_on, ur.ends_on)
       and (
         -- Admin sits outside the card system and holds no cards (CLAUDE.md). Same test has_permission() uses.
         r.is_admin
         or exists (select 1 from public.role_permissions rp where rp.role_id = r.id)
       )
  );
$function$;

alter function private.holds_any_app_role() owner to postgres;
revoke all on function private.holds_any_app_role() from public, anon, authenticated;
grant execute on function private.holds_any_app_role() to rls_definer;

comment on function private.holds_any_app_role() is
  'Does the CALLER hold a live app role (Admin, or a role with a card) in ANY shelter. Owned by postgres to read past the '
  '0392 shelter scope; called only by holds_app_role() when no shelter is in context (the product front door). #pfwrt, 0450.';

create or replace function public.holds_app_role()
 returns boolean
 language sql
 stable security definer
 set search_path to ''
as $function$
  select case
    -- No shelter in context: the product front door (0448). Ask whether this login is in the app at all.
    when public.current_shelter_id() is null then private.holds_any_app_role()
    else exists (
      select 1
        from public.user_roles ur
        join public.roles r on r.id = ur.role_id
       where ur.user_id = (select auth.uid())
         and ur.archived_at is null
         and public.role_row_live(ur.starts_on, ur.ends_on)
         and (
           -- Admin sits outside the card system and holds no cards (CLAUDE.md). Same test has_permission() uses.
           r.is_admin
           or exists (select 1 from public.role_permissions rp where rp.role_id = r.id)
         )
    )
  end;
$function$;

alter function public.holds_app_role() owner to rls_definer;

-- SECOND LAYER, FOUND BY THE HARNESS (supabase/harness/front_door_writes.sql), NOT BY THE DIAGNOSIS.
-- With holds_app_role() answering, claim_write_request() then inserts into write_requests, whose shelter_id defaults to
-- current_shelter_id() (NULL on the front door) and was NOT NULL (0389), and whose restrictive shelter_scope_select (0392) an
-- `insert ... on conflict` must also pass: null = null is not true. So the claim row could not exist at all.
--
-- The fix mirrors 0448 (shelter_hosts): a write_requests row with a NULL shelter_id is a write made on the platform front door.
-- The policies admit such a row ONLY to its own login (user_id = auth.uid()) and ONLY while no shelter is in context, so:
--   * a shelter session never sees a front-door row, and a front-door session never sees a shelter's row (0392 holds);
--   * anon and authenticated hold no table rights on write_requests at all (0292): only the definer functions
--     claim_write_request()/finish_write_request() reach it, and both already scope every row to auth.uid().
-- TO UNDO: delete the null rows, `alter column shelter_id set not null`, and recreate the three policies without the third arm.

alter table public.write_requests alter column shelter_id drop not null;

drop policy if exists shelter_scope_select on public.write_requests;
create policy shelter_scope_select on public.write_requests as restrictive for select to anon, authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id()
         or (shelter_id is null and public.current_shelter_id() is null and user_id = (select auth.uid())));

drop policy if exists shelter_scope_update on public.write_requests;
create policy shelter_scope_update on public.write_requests as restrictive for update to anon, authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id()
         or (shelter_id is null and public.current_shelter_id() is null and user_id = (select auth.uid())));

drop policy if exists shelter_scope_delete on public.write_requests;
create policy shelter_scope_delete on public.write_requests as restrictive for delete to anon, authenticated
  using (public.is_trusted_caller() or shelter_id = public.current_shelter_id()
         or (shelter_id is null and public.current_shelter_id() is null and user_id = (select auth.uid())));
