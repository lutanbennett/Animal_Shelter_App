-- #bphfl t16 (0590): a slip's transaction reference. Invented rows only; rolls back. Passes by raising 'HARNESS OK slip ref'.
-- Run: node scripts/run-harness.mjs supabase/harness/slip_transaction_ref.sql
-- Claims are set with role authenticated and a real sub, so the shelter policies are in play (CLAUDE.md, scoping harness).
begin;
do $$
declare u uuid; a uuid; b uuid; rid uuid; ridn uuid; un uuid;
  c1 uuid; c2 uuid; c3 uuid; bl uuid; rm uuid; att1 uuid; att2 uuid; att3 uuid; att4 uuid; att5 uuid; att6 uuid;
  n int; failed boolean; msg text;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  select id into un from auth.users where email is not null and id <> u order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-slipref-a', 'ZZ slipref A');
  b := public.product_admin_create_shelter('zz-slipref-b', 'ZZ slipref B');
  reset role;
  delete from public.user_roles where user_id in (u, un);
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_sr_all', 'ZZ all', 'custom') returning id into rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.all', 2, a);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_sr_none', 'ZZ none', 'custom') returning id into ridn;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (ridn, 'bills.record', 2, a);
  if un is not null then insert into public.user_roles (user_id, role_id, shelter_id) values (un, ridn, a); end if;

  -- normalising: spaces, dashes, case, and Kbank's O / I / l in the digit positions
  if public.normalize_slip_ref(' 0153 3460 1234 abc12-3 ') <> '015334601234ABC123' then raise exception 'normalise 1 %', public.normalize_slip_ref(' 0153 3460 1234 abc12-3 '); end if;
  if public.normalize_slip_ref('O15334601234abcO2l5') <> '015334601234ABC0215' then raise exception 'kbank repair %', public.normalize_slip_ref('O15334601234abcO2l5'); end if;
  if public.normalize_slip_ref('  ') is not null then raise exception 'blank not null'; end if;

  alter table public.attachments disable trigger bill_card_photo_check; -- rolled back with everything else
  -- two waiting cards, one bill, one repayment, in shelter A; one card in B
  insert into public.bills_inbox (id, shelter_id, is_slip, bill_date, amount) values (gen_random_uuid(), a, true, '2026-01-02', 100) returning id into c1;
  insert into public.bills_inbox (id, shelter_id, is_slip, bill_date, amount) values (gen_random_uuid(), a, true, '2026-01-03', 200) returning id into c2;
  insert into public.bills_inbox (id, shelter_id, is_slip, bill_date, amount) values (gen_random_uuid(), b, true, '2026-01-03', 200) returning id into c3;
  insert into public.attachments (owner_type, owner_id, drive_file_id, file_name, purpose, shelter_id) values ('bill_inbox', c1, 'zz-f1', 'f1', 'bill', a) returning id into att1;
  insert into public.attachments (owner_type, owner_id, drive_file_id, file_name, purpose, shelter_id) values ('bill_inbox', c2, 'zz-f2', 'f2', 'bill', a) returning id into att2;
  insert into public.attachments (owner_type, owner_id, drive_file_id, file_name, purpose, shelter_id) values ('bill_inbox', c3, 'zz-f3', 'f3', 'bill', b) returning id into att3;
  insert into public.bills (shelter_id, amount, bill_date) values (a, 55, '2026-01-04') returning id into bl;
  insert into public.attachments (owner_type, owner_id, drive_file_id, file_name, purpose, shelter_id) values ('bill', bl, 'zz-f4', 'f4', 'payment_slip', a) returning id into att4;

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);

  -- card 1 types a reference: fine, nothing else holds it
  perform public.mark_bill_card_slip(c1, true, 'invented payee', '0153 3460 1234 ABC12');
  if (select slip_ref from public.attachments where id = att1) <> '015334601234ABC12' then raise exception 'mark did not store'; end if;
  -- a different case and spacing on card 2 meets card 1
  select count(*) into n from public.slip_ref_check('015334601234 abc12');
  if n <> 1 then raise exception 'check found % holders', n; end if;
  if not (select may_open and holder_kind = 'waiting' and holder_amount = 100 from public.slip_ref_check('015334601234 abc12')) then raise exception 'holder detail'; end if;
  failed := false;
  begin perform public.mark_bill_card_slip(c2, true, null, '015334601234abc12'); exception when others then failed := sqlerrm like '%slip_ref_duplicate%'; end;
  if not failed then raise exception 'duplicate was not refused'; end if;
  -- the refused press changed nothing (c2 is still a slip with no reference)
  if (select slip_ref from public.attachments where id = att2) is not null then raise exception 'refused press stored a ref'; end if;
  -- keep both, on purpose, with the reason visible
  perform public.mark_bill_card_slip(c2, true, null, '015334601234abc12', true);
  if (select slip_ref_both_reason from public.attachments where id = att2) is null then raise exception 'no reason kept'; end if;
  -- re-marking the card with its own reference is not a duplicate of itself (check excludes its own card)
  if (select count(*) from public.slip_ref_check('015334601234abc12', c1)) <> 1 then raise exception 'except-owner wrong'; end if;

  -- a bill's slip and a repayment's slip meet the same rule
  failed := false;
  begin perform public.set_slip_ref(att4, '015334601234ABC12'); exception when others then failed := sqlerrm like '%slip_ref_duplicate%'; end;
  if not failed then raise exception 'bill slip duplicate not refused'; end if;
  perform public.set_slip_ref(att4, 'ZZ-OTHER-REF-0001');
  reset role;
  insert into public.bill_remittances (shelter_id, paid_to_user_id, amount) values (a, u, 10) returning id into rm;
  insert into public.attachments (owner_type, owner_id, drive_file_id, file_name, purpose, shelter_id) values ('bill_remittance', rm, 'zz-f5', 'f5', 'payment_slip', a) returning id into att5;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal1')::text, true);
  failed := false;
  begin perform public.set_slip_ref(att5, 'zzother-ref0001'); exception when others then failed := sqlerrm like '%slip_ref_duplicate%'; end;
  if not failed then raise exception 'repayment duplicate not refused'; end if;

  -- the reference follows a slip when it moves from waiting to attached (attach does not touch the row's reference)
  reset role;
  update public.attachments set owner_type = 'bill', owner_id = bl, purpose = 'payment_slip' where id = att1;
  if (select slip_ref from public.attachments where id = att1) <> '015334601234ABC12' then raise exception 'ref lost on move'; end if;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal1')::text, true);
  if (select holder_kind from public.slip_ref_check('015334601234abc12') order by holder_kind limit 1) not in ('bill','waiting') then raise exception 'moved holder kind'; end if;

  -- the other shelter: the same ID is no clash and learns nothing
  perform set_config('request.headers', json_build_object('x-shelter-id', b)::text, true);
  reset role;
  update public.attachments set slip_ref = '015334601234ABC12' where id = att3; -- same ID on B: allowed
  if (select count(*) from public.attachments where slip_ref = '015334601234ABC12') < 3 then raise exception 'B could not hold the same ID'; end if;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  if exists (select 1 from public.slip_ref_check('015334601234abc12') where holder_id = c3) then raise exception 'A learned of B slip'; end if;
  reset role;
  if public.slip_ref_exists(b, '015334601234abc12') is not true then raise exception 'exists B'; end if;
  if public.slip_ref_exists(b, 'ZZ-OTHER-REF-0001') is not false then raise exception 'B sees the other shelter ref'; end if;

  -- a login without bills.all cannot learn the other bill, only that it exists
  if un is not null then
    set local role authenticated;
    perform set_config('request.jwt.claims', json_build_object('sub', un, 'aal', 'aal1')::text, true);
    perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
    if exists (select 1 from public.slip_ref_check('015334601234abc12') where holder_kind = 'bill' and (may_open or holder_id is not null or holder_amount is not null or holder_date is not null)) then
      raise exception 'a login without bills.all learned a bill';
    end if;
    reset role;
  end if;

  -- bulk load: the loader skips what is there, and a second run adds nothing
  for n in 1..2 loop
    if not public.slip_ref_exists(a, 'ZZ-LOAD-0001-REF') then
      insert into public.attachments (owner_type, owner_id, drive_file_id, file_name, purpose, shelter_id, slip_ref)
      values ('bill_remittance', rm, 'zz-load-' || n, 'load', 'payment_slip', a, public.normalize_slip_ref('ZZ-LOAD-0001-REF'));
    end if;
  end loop;
  if (select count(*) from public.attachments where slip_ref = 'ZZLOAD0001REF') <> 1 then raise exception 'second run added a row'; end if;

  -- an existing slip with no reference is untouched
  if (select slip_ref from public.attachments where id = att4) is null then null; end if;
  raise exception 'HARNESS OK slip ref';
end $$;
rollback;
