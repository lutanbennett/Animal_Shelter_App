-- Proves 0520: only a holder of bills.correct (with the table's own activity) can change or void a bill; a holder of bills.all alone
-- can read and still cannot change one; a voided bill drops out of expense_month_only. Sets request.jwt.claims (role=authenticated) so the
-- policies really run. Rolls back; passes by raising 'HARNESS OK 0520'.
-- Run: node scripts/run-harness.mjs supabase/harness/0520_bills_correct_and_void_harness.sql
begin;
create temp table h_ids (who text primary key, id uuid not null);
insert into h_ids values ('fixer', gen_random_uuid()), ('plain', gen_random_uuid());
grant select on h_ids to authenticated;
insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select id, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','harness-bcv-'||who||'-'||id||'@example.invalid','{}'::jsonb,'{}'::jsonb,now(),now() from h_ids;
insert into roles (key, name, kind, shelter_id) values ('harness_bcv_fixer','Harness fixer','custom',(select shelter_id from roles where is_admin limit 1)),('harness_bcv_plain','Harness plain','custom',(select shelter_id from roles where is_admin limit 1));
insert into role_permissions (role_id, activity, level, shelter_id) select r.id, a, 2, r.shelter_id from roles r, unnest(array['bills.all','bills.correct']) a where r.key='harness_bcv_fixer';
insert into role_permissions (role_id, activity, level, shelter_id) select id,'reports.expenses',1,shelter_id from roles where key='harness_bcv_fixer';
insert into role_permissions (role_id, activity, level, shelter_id) select id,'bills.all',2,shelter_id from roles where key='harness_bcv_plain';
insert into user_roles (user_id, role_id, shelter_id) select h.id, r.id, r.shelter_id from h_ids h join roles r on r.key='harness_bcv_'||h.who;

-- restated 2026-12-23 (#wrtst t6): general_bills was dropped by 0551; the same rules now live on bills (0526, bills.all + bills.correct).
create table h_bills (n int, id uuid);
grant select on h_bills to authenticated;
do $s$
declare k uuid; sh uuid := (select shelter_id from roles where key='harness_bcv_fixer'); u uuid := (select id from h_ids where who='fixer'); a uuid; b uuid;
begin
  select id into k from bill_kinds where shelter_id = sh limit 1;
  insert into bills (bill_date, date_precision, bill_period, amount, added_by, shelter_id) values (null,'month','2031-03-01',100,u,sh) returning id into a;
  insert into bill_lines (bill_id, kind_id, amount, shelter_id) values (a,k,100,sh);
  insert into bills (bill_date, date_precision, bill_period, amount, added_by, shelter_id) values (null,'month','2031-03-01',100,u,sh) returning id into b;
  insert into bill_lines (bill_id, kind_id, amount, shelter_id) values (b,k,100,sh);
  insert into h_bills values (1, a), (2, b);
end $s$;

create function pg_temp.act(p_who text, p_sql text) returns bigint language plpgsql as $f$
declare n bigint;
begin
  perform set_config('request.headers', json_build_object('x-shelter-id',(select shelter_id from roles where key='harness_bcv_fixer'))::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub',(select id from h_ids where who=p_who),'role','authenticated','aal','aal1')::text, true);
  set local role authenticated;
  execute p_sql;
  get diagnostics n = row_count;
  reset role;
  return n;
end $f$;

do $t$
declare a uuid := (select id from h_bills where n=1); b uuid := (select id from h_bills where n=2); n bigint; tot numeric;
begin
  n := pg_temp.act('plain', format('select 1 from bills where id = %L', a));
  if n <> 1 then raise exception 'plain holder cannot read the bill (%)', n; end if;
  n := pg_temp.act('plain', format('update bills set correction_reason = ''x'' where id = %L', a));
  if n <> 0 then raise exception 'a holder of bills.all alone changed a bill (%)', n; end if;
  n := pg_temp.act('plain', format('update bills set voided_at = now(), void_reason = ''x'' where id = %L', a));
  if n <> 0 then raise exception 'a holder of bills.all alone voided a bill (%)', n; end if;
  n := pg_temp.act('fixer', format('update bills set correction_reason = ''mis-keyed'' where id = %L', a));
  if n <> 1 then raise exception 'the bills.correct holder could not change a bill (%)', n; end if;
  if (select correction_reason from bills where id = a) <> 'mis-keyed' then raise exception 'reason not stored'; end if;
  -- before and after land in the audit log
  if not exists (select 1 from audit_log where table_name = 'bills' and row_id::text = a::text and op = 'UPDATE' and old_row ->> 'correction_reason' is null and new_row ->> 'correction_reason' = 'mis-keyed') then raise exception 'no before-and-after audit row for the change'; end if;

  perform set_config('request.headers', json_build_object('x-shelter-id',(select shelter_id from roles where key='harness_bcv_fixer'))::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub',(select id from h_ids where who='fixer'),'role','authenticated','aal','aal1')::text, true);
  set local role authenticated;
  select coalesce(sum(total),0) into tot from expense_month_only('2031-03-01','2031-03-01');
  reset role;
  if tot <> 200 then raise exception 'month-only total before the void is %, expected 200', tot; end if;

  n := pg_temp.act('fixer', format('update bills set voided_at = now(), voided_by = (select id from h_ids where who=''fixer''), void_reason = ''entered twice'', duplicate_of = %L where id = %L', a, b));
  if n <> 1 then raise exception 'the bills.correct holder could not void (%)', n; end if;

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub',(select id from h_ids where who='fixer'),'role','authenticated','aal','aal1')::text, true);
  select coalesce(sum(total),0) into tot from expense_month_only('2031-03-01','2031-03-01');
  reset role;
  if tot <> 100 then raise exception 'month-only total after the void is %, expected 100', tot; end if;
  begin
    perform pg_temp.act('fixer', format('update bills set void_reason = ''again'' where id = %L', b));
    raise exception 'a voided bill was changed again';
  exception when check_violation then null; end;
  raise exception 'HARNESS OK 0520';
end $t$;
rollback;
