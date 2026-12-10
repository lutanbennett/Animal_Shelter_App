-- Proves 0514 expense_less_precise(): rows for a caller holding reports.expenses, 42501 for one without. Rolls back.
-- Sets request.jwt.claims (role=authenticated) so the permission guard really runs, unlike the earlier harness that stubbed it.
begin;
create temp table h_ids (who text primary key, id uuid not null);
insert into h_ids values ('holder', gen_random_uuid()), ('other', gen_random_uuid());
grant select on h_ids to authenticated;
insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select id, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','harness-elp-'||who||'-'||id||'@example.invalid','{}'::jsonb,'{}'::jsonb,now(),now() from h_ids;
insert into roles (key, name, kind, shelter_id) values ('harness_elp_yes','Harness yes','custom',(select shelter_id from roles where is_admin limit 1)),('harness_elp_no','Harness no','custom',(select shelter_id from roles where is_admin limit 1));
insert into role_permissions (role_id, activity, level, shelter_id) select id,'reports.expenses',1,shelter_id from roles where key='harness_elp_yes';
insert into role_permissions (role_id, activity, level, shelter_id) select id,'stock.count',2,shelter_id from roles where key='harness_elp_no';
insert into user_roles (user_id, role_id, shelter_id) select h.id, r.id, r.shelter_id from h_ids h join roles r on r.key='harness_elp_yes' where h.who='holder';
insert into user_roles (user_id, role_id, shelter_id) select h.id, r.id, r.shelter_id from h_ids h join roles r on r.key='harness_elp_no' where h.who='other';

do $s$
declare k uuid; sh uuid := (select shelter_id from roles where is_admin limit 1); u uuid := (select id from h_ids where who='holder');
begin
  select id into k from bill_kinds limit 1;
  insert into general_bills (kind_id, bill_date, date_precision, bill_period, amount, added_by, shelter_id) values
    (k,null,'month','2031-03-01',100,u,sh),(k,null,'month','2031-03-01',200,u,sh),(k,null,'year','2031-01-01',50,u,sh),(k,null,'none',null,7,u,sh),(k,'2031-03-05','day',null,999,u,sh);
  insert into utility_bills (kind_id, bill_date, date_precision, bill_period, covers_month, amount, added_by, shelter_id)
    values (k,null,'month','2031-03-01','2031-03-01',11,u,sh);
end $s$;

create function pg_temp.call(p_uid uuid) returns text language plpgsql as $f$
declare v text;
begin
  perform set_config('request.headers', json_build_object('x-shelter-id',(select shelter_id from roles where key='harness_elp_yes'))::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub',p_uid,'role','authenticated','aal','aal1')::text, true);
  set local role authenticated;
  begin
    select string_agg(date_precision||':'||bills||':'||total, ',' order by date_precision) into v from expense_less_precise('2031-01-01','2031-12-31');
  exception when others then v := 'ERR:'||sqlstate; end;
  reset role;
  perform set_config('request.jwt.claims','',true);
  perform set_config('request.headers','',true);
  return v;
end $f$;
create function pg_temp.anon() returns text language plpgsql as $f$
declare v text;
begin
  perform set_config('request.jwt.claims', json_build_object('role','anon')::text, true);
  set local role anon;
  begin perform * from expense_less_precise('2031-01-01','2031-12-31'); v := 'ran';
  exception when others then v := 'ERR:'||sqlstate||' '||sqlerrm; end;
  reset role;
  return v;
end $f$;

do $r$
declare h text := pg_temp.call((select id from h_ids where who='holder'));
        o text := pg_temp.call((select id from h_ids where who='other'));
        a text := pg_temp.anon();
begin
  raise exception 'RESULT holder=[%] other=[%] anon=[%]', h, o, a;
end $r$;
rollback;
