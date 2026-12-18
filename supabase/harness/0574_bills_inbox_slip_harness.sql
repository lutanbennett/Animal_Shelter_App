-- #bphfl t14 (0574): a slip waits in the Bills inbox, never becomes a bill, attaches to a bill as its payment_slip. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0574_bills_inbox_slip_harness.sql   (passes by raising 'HARNESS OK bphfl slip')
-- Signed-in logins carry role=authenticated claims; the anon block sets role=anon claims and proves anon cannot execute either function.
begin;
do $$
declare
  u uuid; a uuid; rid uuid; k_food uuid; card uuid; card2 uuid; bill uuid; b2 uuid; failed boolean;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-slip-a', 'ZZ slip A');
  perform public.seed_shelter_defaults(a);
  reset role;
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select id into k_food from bill_kinds where shelter_id = a and key = 'food';
  delete from public.user_roles where user_id = u;
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_slip', 'ZZ slip', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.record', 2, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);

  insert into bills_inbox default values returning id into card;
  insert into bills_inbox default values returning id into card2;
  perform record_attachment('bill_inbox', card, 'zz-slip-1', 's.jpg');
  perform mark_bill_card_slip(card, true, '  CP AXTRA  ');
  if not (select is_slip and slip_payee = 'CP AXTRA' from bills_inbox where id = card) then raise exception 'slip not marked or payee not trimmed'; end if;
  failed := false;
  begin perform attach_slip_to_bill(card, card2); exception when others then failed := sqlerrm = 'bill.save_not_allowed'; end;
  if not failed then raise exception 'a recorder attached a slip'; end if;

  -- a Bills card holder: cannot finalise a slip into a bill, can attach it to a typed bill
  reset role;
  delete from public.role_permissions where role_id = rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.all', 2, a);
  set local role authenticated;
  failed := false;
  begin perform finalise_bill_card(card, '{"amount":100}', json_build_array(json_build_object('kind_id', k_food, 'amount', 100))::jsonb); exception when others then failed := sqlerrm = 'bill.slip_never_a_bill'; end;
  if not failed then raise exception 'a slip was finalised into a bill'; end if;
  if (select count(*) from bills) <> 0 then raise exception 'a bill was made from a slip'; end if;
  if not exists (select 1 from bills_inbox where id = card and bill_id is null) then raise exception 'slip left the queue wrongly'; end if;

  bill := save_bill('{"amount":100}', json_build_array(json_build_object('kind_id', k_food, 'amount', 100))::jsonb);
  perform attach_slip_to_bill(card, bill);
  if not exists (select 1 from attachments where owner_type = 'bill' and owner_id = bill and purpose = 'payment_slip') then raise exception 'slip file not on the bill as payment_slip'; end if;
  if (select bill_id from bills_inbox where id = card) is distinct from bill then raise exception 'card not stamped'; end if;
  failed := false;
  begin perform attach_slip_to_bill(card, bill); exception when others then failed := sqlerrm = 'bill.card_done'; end;
  if not failed then raise exception 'slip attached twice'; end if;
  failed := false;
  begin perform attach_slip_to_bill(card2, bill); exception when others then failed := sqlerrm = 'bill.card_done'; end;
  if not failed then raise exception 'an unmarked card was attached as a slip'; end if;

  -- anon runs neither
  reset role;
  set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  failed := false;
  begin perform mark_bill_card_slip(card2, true, null); exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'anon marked a slip'; end if;
  failed := false;
  begin perform attach_slip_to_bill(card2, bill); exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'anon attached a slip'; end if;
  reset role;
  raise exception 'HARNESS OK bphfl slip';
end $$;
rollback;
