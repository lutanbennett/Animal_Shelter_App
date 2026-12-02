-- Proves 0464: the new columns round-trip through product_admin_set_shelter_account_holder (8 args) and product_admin_shelters(),
-- the old 5-arg setter still works, and no other shelter changes. begin..rollback; ends with a raise carrying the result.
begin;
do $$
declare v_uid uuid; v_sh uuid; v_before int; v_after int; v_other_before text; v_other_after text; r record;
begin
  select user_id into v_uid from public.product_admins limit 1;
  if v_uid is null then raise exception 'HARNESS: no product admin on dev to act as'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  select count(*) into v_before from public.product_admin_shelters();
  select id into v_sh from public.product_admin_shelters() order by created_at limit 1;
  select string_agg(x::text, '|' order by x::text) into v_other_before from (select s.id, s.account_holder_name, s.account_holder_line, s.account_holder_messenger, s.account_holder_whatsapp from public.product_admin_shelters() s where s.id <> v_sh) x;
  perform public.product_admin_set_shelter_account_holder(v_sh, 'Harness Holder', 'h@example.invalid', '+66 80 000 0000', 'Somewhere', 'harness-line', 'harness.messenger', '+66800000000');
  select * into r from public.product_admin_shelters() where id = v_sh;
  if r.account_holder_line is distinct from 'harness-line' or r.account_holder_messenger is distinct from 'harness.messenger' or r.account_holder_whatsapp is distinct from '+66800000000' or r.account_holder_name <> 'Harness Holder' then
    raise exception 'HARNESS FAIL: round trip %', r; end if;
  -- blanks become null
  perform public.product_admin_set_shelter_account_holder(v_sh, 'Harness Holder', null, null, null, '  ', '', null);
  select * into r from public.product_admin_shelters() where id = v_sh;
  if r.account_holder_line is not null or r.account_holder_messenger is not null or r.account_holder_whatsapp is not null then raise exception 'HARNESS FAIL: blanks'; end if;
  -- a five-key call (what the live console sends) still works and nulls the new columns
  perform public.product_admin_set_shelter_account_holder(v_sh, 'Harness Holder', null, null, null, 'keep-me', null, null);
  perform public.product_admin_set_shelter_account_holder(v_sh, 'Old Caller', null, null, null);
  select * into r from public.product_admin_shelters() where id = v_sh;
  if r.account_holder_name <> 'Old Caller' or r.account_holder_line is not null then raise exception 'HARNESS FAIL: five-key call'; end if;
  select count(*) into v_after from public.product_admin_shelters();
  select string_agg(x::text, '|' order by x::text) into v_other_after from (select s.id, s.account_holder_name, s.account_holder_line, s.account_holder_messenger, s.account_holder_whatsapp from public.product_admin_shelters() s where s.id <> v_sh) x;
  if v_before <> v_after or v_other_before is distinct from v_other_after then raise exception 'HARNESS FAIL: counts or another shelter changed'; end if;
  raise exception 'HARNESS PASS: rows % before and % after, other shelters unchanged', v_before, v_after;
end $$;
rollback;
