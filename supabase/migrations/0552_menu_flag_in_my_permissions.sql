-- consumer: src/lib/permissions/can.ts
--
-- my_permissions() also says whether the left-hand menu shows (#mpmnu), so the header stops reading roles.show_menu
-- in a request of its own. True while ANY live role held has roles.show_menu (0247), as before. Layout only: nothing
-- about who may do what moves. Same body as 0512 otherwise. docs/decisions/2026-12-16-menu-flag-round-trip.md
-- Re-runnable. create or replace keeps the owner (rls_definer) and grants.

create or replace function public.my_permissions()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  with mine as (
    select r.*, ur.is_main, ur.created_at as held_since
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
     where ur.user_id = (select auth.uid())
       and ur.archived_at is null
       and public.role_row_live(ur.starts_on, ur.ends_on)
  ),
  main as (select * from mine order by is_main desc, held_since limit 1),
  wide as (
    select
      bool_or(mine.is_admin) as is_admin,
      bool_or(mine.show_menu) as show_menu,
      jsonb_agg(key order by is_main desc, held_since) as role_keys
    from mine
  )
  select jsonb_build_object(
    'role', jsonb_build_object(
      'key', m.key, 'name', m.name, 'name_th', m.name_th, 'kind', m.kind,
      'home_path', m.home_path,
      'labels', private.labels_keep(jsonb_build_object('name', m.labels -> 'name'))
    ),
    'roles', w.role_keys,
    'is_admin', w.is_admin,
    'show_menu', w.show_menu,
    'permissions', case
      when w.is_admin
        then (select coalesce(jsonb_object_agg(a.key, 2), '{}'::jsonb) from public.permission_activities a)
      else (select coalesce(jsonb_object_agg(x.activity, x.level), '{}'::jsonb)
              from (select rp.activity, max(rp.level) as level
                      from public.role_permissions rp
                     where rp.role_id in (select id from mine)
                     group by rp.activity) x)
    end
  )
  from main m, wide w;
$function$;
