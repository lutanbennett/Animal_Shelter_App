-- consumer: src/app/management/explorer/page.tsx, src/app/management/explorer/actions.ts, src/lib/permissions/cards.ts, src/lib/permissions/catalogue.ts
--
-- SHARING REPORT EXPLORER VIEWS WITH THE WHOLE SHELTER (#xprpt t4). 0618 made saved_dashboard_views and left shelter-wide rows writable by
-- nobody until this card. The card is the only thing that lets a login write a scope = 'shelter' row. Personal views are unchanged (own rows, no card).
-- Reading a shelter view needs no card: what it SHOWS is still re-checked per subject by explorer_totals().
--
-- Given to no role; Admin gets nothing here (Admin is outside the card system). Re-runnable.

select set_config('request.headers', json_build_object('x-shelter-id', (select id::text from shelters order by created_at, id limit 1))::text, true);
insert into permission_activities (key, kind, area, sort)
values ('reports.explorer_share', 'yesno', 'management', 112)
on conflict (key) do update set kind = excluded.kind, area = excluded.area;

insert into card_grants (card, activity, level)
values ('share_explorer_views', 'reports.explorer_share', 2)
on conflict (card, activity) do update set level = excluded.level;

insert into card_features (card, feature_id)
select 'share_explorer_views', cf.feature_id from card_features cf where cf.card = 'view_expenses'
on conflict (card) do update set feature_id = excluded.feature_id;
select set_config('request.headers', '', true);

drop policy if exists saved_dashboard_views_insert on public.saved_dashboard_views;
create policy saved_dashboard_views_insert on public.saved_dashboard_views for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (scope = 'personal' or (scope = 'shelter' and (select has_permission('reports.explorer_share'))))
  );
drop policy if exists saved_dashboard_views_update on public.saved_dashboard_views;
create policy saved_dashboard_views_update on public.saved_dashboard_views for update to authenticated
  using ((scope = 'personal' and owner_id = (select auth.uid())) or (scope = 'shelter' and (select has_permission('reports.explorer_share'))))
  with check ((scope = 'personal' and owner_id = (select auth.uid())) or (scope = 'shelter' and (select has_permission('reports.explorer_share'))));
drop policy if exists saved_dashboard_views_delete on public.saved_dashboard_views;
create policy saved_dashboard_views_delete on public.saved_dashboard_views for delete to authenticated
  using ((scope = 'personal' and owner_id = (select auth.uid())) or (scope = 'shelter' and (select has_permission('reports.explorer_share'))));
