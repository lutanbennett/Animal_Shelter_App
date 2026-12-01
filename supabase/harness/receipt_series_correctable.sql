-- Harness for 0462 (#rcpsx): begin..rollback. Proves both directions:
--   a shelter that set letters and issued nothing can correct them; the old counter row goes, the new one is made at 1,
--     and product_admin_shelters() says it is correctable before and after;
--   a shelter whose counter has moved (a receipt was issued) is still refused with the function's own message, and is
--     reported as not correctable; the capital-letters and other-shelter checks still hold.
begin;
do $$
declare v_a uuid; v_b uuid; v_user uuid; v_series text; v_msg text; v_ok boolean;
begin
  insert into auth.users (id, email) values (gen_random_uuid(), 'harness-0462@example.invalid') returning id into v_user;
  insert into public.product_admins (user_id) values (v_user);
  insert into public.shelters (key, name) values ('h0462a', 'Harness 0462 A') returning id into v_a;
  insert into public.shelters (key, name) values ('h0462b', 'Harness 0462 B') returning id into v_b;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);

  perform public.product_admin_set_shelter_receipts(v_a, 'HZQA', '{"TH":{"name":"x"}}'::jsonb);
  perform public.product_admin_set_shelter_receipts(v_b, 'HZQB', '{"TH":{"name":"x"}}'::jsonb);

  select receipt_series_correctable into v_ok from public.product_admin_shelters() where id = v_a;
  if v_ok is not true then raise exception 'FAIL A not reported correctable before issuing: %', v_ok; end if;

  -- Correct A's typo while nothing is issued.
  perform public.product_admin_set_shelter_receipts(v_a, 'hzqc', '{"TH":{"name":"y"}}'::jsonb);
  select receipt_series into v_series from public.shelters where id = v_a;
  if v_series <> 'HZQC' then raise exception 'FAIL A series not corrected: %', v_series; end if;
  if exists (select 1 from public.receipt_counters where series = 'HZQA') then raise exception 'FAIL old counter row left behind'; end if;
  if not exists (select 1 from public.receipt_counters where series = 'HZQC' and shelter_id = v_a and next_value = 1) then raise exception 'FAIL new counter row missing'; end if;
  select receipt_series_correctable into v_ok from public.product_admin_shelters() where id = v_a;
  if v_ok is not true then raise exception 'FAIL A not correctable after correcting'; end if;

  -- The freed letters can be taken by another shelter; letters another shelter holds cannot.
  v_msg := null;
  begin perform public.product_admin_set_shelter_receipts(v_a, 'HZQB', '{"TH":{"name":"y"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
  if v_msg is distinct from 'receipt series already used by another shelter' then raise exception 'FAIL taking B''s letters: %', v_msg; end if;
  v_msg := null;
  begin perform public.product_admin_set_shelter_receipts(v_a, 'hz-1', '{"TH":{"name":"y"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
  if v_msg is distinct from 'receipt series must be capital letters' then raise exception 'FAIL letters check: %', v_msg; end if;

  -- B issues a receipt (issue_donation_receipt moves the counter; it is the only thing that does).
  update public.receipt_counters set next_value = 2 where series = 'HZQB';
  select receipt_series_correctable into v_ok from public.product_admin_shelters() where id = v_b;
  if v_ok is not false then raise exception 'FAIL B reported correctable after issuing: %', v_ok; end if;
  v_msg := null;
  begin perform public.product_admin_set_shelter_receipts(v_b, 'HZQD', '{"TH":{"name":"x"}}'::jsonb); exception when others then v_msg := sqlerrm; end;
  if v_msg is distinct from 'this shelter already has receipt series HZQB' then raise exception 'FAIL B not refused with own message: %', v_msg; end if;
  -- Issuers may still be corrected with the series unchanged.
  perform public.product_admin_set_shelter_receipts(v_b, 'HZQB', '{"TH":{"name":"z"}}'::jsonb);
  if (select receipt_issuers->'TH'->>'name' from public.shelters where id = v_b) <> 'z' then raise exception 'FAIL B issuers not corrected'; end if;

  raise exception 'HARNESS OK: unissued series corrected, old counter removed, new at 1; issued series refused with its own message; letters and other-shelter checks hold; issuers still editable';
end $$;
rollback;
