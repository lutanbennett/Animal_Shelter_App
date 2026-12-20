-- #hldrs t4 (0586): a held file may name a bill or a waiting bill card; each is counted for a login holding the card its route asks, not for another card,
-- not for another shelter; and a bill with a held photo is not on the missing-documents list. Rolls back.
-- request.jwt.claims is set with a user (authenticated, per-shelter x-shelter-id) so is_trusted_caller() is NOT true and the shelter policies apply.
-- Run: node scripts/run-harness.mjs supabase/harness/0586_held_bill_photos_harness.sql   (passes by raising 'HARNESS OK held bill photos')
begin;
do $$
declare u uuid; a uuid; b uuid; failed boolean; v uuid := gen_random_uuid(); bill_a uuid; r_none uuid; r_bills uuid; r_deliv uuid; t text; n int;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-bp-a', 'ZZ bp A');
  b := public.product_admin_create_shelter('zz-bp-b', 'ZZ bp B');
  reset role;
  delete from public.user_roles where user_id = u;

  set local role service_role;
  perform public.mark_drive_disconnected(a);
  perform public.mark_drive_disconnected(b);
  foreach t in array array['bill', 'bill_inbox'] loop
    insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id) values (a, 'record', 1, 'zz-' || t, t, v);
  end loop;
  insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id) values (b, 'record', 1, 'zz-other-bill', 'bill', v);
  foreach t in array array['bill_remittance', 'stock_receipt', 'attachment'] loop
    failed := false;
    begin insert into public.held_files (shelter_id, inbox, size_bytes, platform_file_id, record_owner_type, record_owner_id) values (a, 'record', 1, 'zz-bad-' || t, t, v);
    exception when check_violation then failed := true; end;
    if not failed then raise exception 'owner type % accepted', t; end if;
  end loop;
  -- a bill with no document, and a second with a held photo
  insert into public.bills (shelter_id, amount, bill_date) values (a, 10, current_date) returning id into bill_a;
  insert into public.bills_inbox (id, shelter_id, taken_by) values (v, a, u);
  reset role;

  -- three roles by card: none, bills.all only, stock.delivery only
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_bp_none', 'ZZ none', 'custom') returning id into r_none;
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_bp_bills', 'ZZ bills', 'custom') returning id into r_bills;
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_bp_deliv', 'ZZ deliv', 'custom') returning id into r_deliv;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (r_bills, 'bills.all', 2, a), (r_deliv, 'stock.delivery', 2, a);

  -- no card: told 0 for both
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, r_none, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal1', 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  if public.record_files_waiting('bill', v) <> 0 or public.record_files_waiting('bill_inbox', v) <> 0 then raise exception 'a login with no card was told a count'; end if;
  reset role;

  -- bills.all: sees the bill's file and the card's file
  update public.user_roles set role_id = r_bills where user_id = u;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal1', 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  if public.record_files_waiting('bill', v) <> 1 then raise exception 'bills.all: bill count %', public.record_files_waiting('bill', v); end if;
  if public.record_files_waiting('bill_inbox', v) <> 1 then raise exception 'bills.all: card count %', public.record_files_waiting('bill_inbox', v); end if;
  -- another shelter's header: nothing of A's, and B's own bill file is not this login's to count
  perform set_config('request.headers', json_build_object('x-shelter-id', b)::text, true);
  if public.record_files_waiting('bill', v) <> 0 then raise exception 'bills.all on B counted %', public.record_files_waiting('bill', v); end if;
  reset role;

  -- stock.delivery only: the card is read through may_see_bill_card (0530), which for a delivery login needs a card from a DELIVERY it took; this card is not one, so 0; and not the bill
  update public.user_roles set role_id = r_deliv where user_id = u;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal1', 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  if public.record_files_waiting('bill_inbox', v) <> 0 then raise exception 'delivery login counted a card that is not a delivery card: %', public.record_files_waiting('bill_inbox', v); end if;
  if public.record_files_waiting('bill', v) <> 0 then raise exception 'delivery was told a bill count'; end if;
  reset role;

  -- missing-documents list: bills.all login sees the bill with no photo, and stops seeing it once its photo is held
  update public.user_roles set role_id = r_bills where user_id = u;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal1', 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  select count(*) into n from public.records_awaiting_document where record_id = bill_a;
  reset role;
  if n = 1 then
    -- held row names the bill: not awaiting
    update public.held_files set record_owner_id = bill_a where shelter_id = a and record_owner_type = 'bill';
    set local role authenticated;
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'aal', 'aal1', 'role', 'authenticated')::text, true);
    perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
    select count(*) into n from public.records_awaiting_document where record_id = bill_a;
    reset role;
    if n <> 0 then raise exception 'a bill with a held photo is still awaiting its document'; end if;
  else
    raise exception 'the bill with no photo was not on the missing-documents list (n=%)', n;
  end if;
  raise exception 'HARNESS OK held bill photos';
end $$;
rollback;
