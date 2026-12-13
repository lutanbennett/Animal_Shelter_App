-- #bdsln step 3 (0529): record, review, finalise, reject, and who may. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/0529_bill_review_harness.sql   (passes by raising 'HARNESS OK bdsln3')
-- It proves what a signed-in login meets. It says nothing about anon beyond the grants.
begin;
do $$
declare
  u uuid; a uuid; rid uuid; k_food uuid; card uuid; card2 uuid; bill uuid; n int; failed boolean;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-bills-a', 'ZZ bills A');
  perform public.seed_shelter_defaults(a);
  reset role;
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);

  select id into k_food from bill_kinds where shelter_id = a and key = 'food';
  delete from public.user_roles where user_id = u; -- rolled back with everything else
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_rec', 'ZZ record', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.record', 2, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);

  -- a recorder records a card with a photo, and can write no bill
  insert into bills_inbox default values returning id into card;
  insert into bills_inbox default values returning id into card2;
  perform record_attachment('bill_inbox', card, 'zz-drive-1', 'a.jpg');
  update bills_inbox set amount = 100, note = 'ZZ' where id = card;
  failed := false;
  begin perform save_bill('{"amount":10}', '[]'); exception when others then failed := sqlerrm = 'bill.save_not_allowed'; end;
  if not failed then raise exception 'a recorder saved a bill'; end if;
  failed := false;
  begin perform finalise_bill_card(card, '{"amount":100}', '[]'); exception when others then failed := sqlerrm = 'bill.save_not_allowed'; end;
  if not failed then raise exception 'a recorder finalised'; end if;
  failed := false;
  begin perform reject_bill_card(card, 'no'); exception when others then failed := sqlerrm = 'bill.save_not_allowed'; end;
  if not failed then raise exception 'a recorder rejected'; end if;
  failed := false;
  begin update bills_inbox set rejected_at = now() where id = card; exception when insufficient_privilege then failed := true; end;
  if not failed then raise exception 'a recorder stamped a card'; end if;
  delete from bills_inbox where id = card;
  if not exists (select 1 from bills_inbox where id = card) then raise exception 'a card with a photo was deleted'; end if;
  if (select count(*) from bills) <> 0 then raise exception 'a recorder reads bills'; end if;

  -- the Bills card sees it, finalises it, and the photo moves
  reset role;
  delete from public.role_permissions where role_id = rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.all', 2, a);
  set local role authenticated;
  bill := finalise_bill_card(card, '{"amount":100}', json_build_array(json_build_object('kind_id', k_food, 'amount', 100))::jsonb);
  set constraints all immediate; set constraints all deferred;
  if (select bill_id from bills_inbox where id = card) is distinct from bill then raise exception 'card not stamped'; end if;
  if not exists (select 1 from attachments where owner_type = 'bill' and owner_id = bill) then raise exception 'photo not moved'; end if;
  failed := false;
  begin perform finalise_bill_card(card, '{"amount":100}', '[]'); exception when others then failed := sqlerrm = 'bill.card_done'; end;
  if not failed then raise exception 'a card was finalised twice'; end if;
  failed := false;
  begin perform reject_bill_card(card2, ' '); exception when others then failed := sqlerrm = 'bill.reason_needed'; end;
  if not failed then raise exception 'rejected with no reason'; end if;
  perform record_attachment('bill_inbox', card2, 'zz-drive-3', 'c.jpg');
  perform reject_bill_card(card2, 'ZZ blurred');
  delete from attachments where owner_type = 'bill_inbox' and owner_id = card2;
  if not exists (select 1 from attachments where owner_type = 'bill_inbox' and owner_id = card2) then raise exception 'a rejected card lost its photo'; end if;
  if (select rejected_by from bills_inbox where id = card2) is distinct from u then raise exception 'rejection not stamped'; end if;
  failed := false;
  begin perform record_attachment('bill_inbox', card2, 'zz-drive-2', 'b.jpg'); exception when others then failed := sqlerrm = 'bill.card_done'; end;
  if not failed then raise exception 'a photo was added to a rejected card'; end if;
  delete from attachments where owner_type = 'bill' and owner_id = card2;
  select count(*) into n from bills_inbox where bill_id is null and rejected_at is null and id in (card, card2);
  if n <> 0 then raise exception 'still waiting: %', n; end if;
  raise exception 'HARNESS OK bdsln3';
end $$;
rollback;
