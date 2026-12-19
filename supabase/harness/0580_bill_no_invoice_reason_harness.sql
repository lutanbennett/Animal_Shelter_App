-- #blimp t56 / #slgap t5 (0580): the no-invoice reason. Rolls back. Run: node scripts/run-harness.mjs supabase/harness/0580_bill_no_invoice_reason_harness.sql
-- Passes by raising 'HARNESS OK noinv'. Uses login claims (role authenticated) for the card and shelter proofs.
begin;
do $$
declare
  u uuid; a uuid; b uuid; rid uuid; sup uuid; h uuid; l uuid; d uuid; n uuid; x uuid; nbill uuid; c int; failed boolean; r text;
begin
  select id into u from auth.users where email is not null order by created_at limit 1;
  insert into public.product_admins (user_id) values (u) on conflict do nothing;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  a := public.product_admin_create_shelter('zz-noinv-a', 'ZZ noinv A');
  b := public.product_admin_create_shelter('zz-noinv-b', 'ZZ noinv B');
  perform public.seed_shelter_defaults(a);
  perform public.seed_shelter_defaults(b);
  reset role;
  perform set_config('request.headers', json_build_object('x-shelter-id', a)::text, true);
  insert into suppliers (name, shelter_id) values ('ZZ noinv supplier', a) returning id into sup;
  delete from public.user_roles where user_id = u;
  insert into public.roles (shelter_id, key, name, kind) values (a, 'zz_noinv', 'ZZ noinv', 'custom') returning id into rid;
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, a);
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.all', 2, a), (rid, 'bills.correct', 2, a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);

  -- history at creation, no slip: accepted, stamped with who and when, and NOT in the awaiting list
  h := save_bill(json_build_object('amount', 100, 'supplier_id', sup, 'no_invoice_reason', 'history')::jsonb, '[]');
  if (select no_invoice_reason from bills where id = h) <> 'history' or (select no_invoice_declared_at from bills where id = h) is null then raise exception 'history not stamped'; end if;
  if exists (select 1 from records_awaiting_document where record_id = h) then raise exception 'history bill still chased'; end if;
  -- it is still findable as missing its primary document (the plain query)
  if not exists (select 1 from bills b2 where b2.id = h and not exists (select 1 from attachments a2 where a2.owner_type='bill' and a2.owner_id=b2.id and a2.purpose='bill')) then raise exception 'history bill not findable'; end if;

  -- an ordinary bill with no reason is chased
  n := save_bill(json_build_object('amount', 50, 'supplier_id', sup)::jsonb, '[]');
  if not exists (select 1 from records_awaiting_document where record_id = n) then raise exception 'plain bill not chased'; end if;

  -- an edit that omits the key, or sends a different one, leaves the reason alone
  perform save_bill(json_build_object('id', h, 'amount', 120, 'supplier_id', sup, 'correction_reason', 'fix')::jsonb, '[]');
  perform save_bill(json_build_object('id', h, 'amount', 120, 'supplier_id', sup, 'correction_reason', 'fix', 'no_invoice_reason', 'lost')::jsonb, '[]');
  if (select no_invoice_reason from bills where id = h) <> 'history' then raise exception 'an edit changed the reason'; end if;

  -- lost / damaged / never_issued refused with no slip, at creation and by declaration
  foreach r in array array['lost','damaged','never_issued'] loop
    failed := false;
    begin perform declare_no_invoice(n, r, 'x'); exception when others then failed := sqlerrm = 'bill.no_invoice_needs_slip'; end;
    if not failed then raise exception '% accepted without a slip', r; end if;
    failed := false;
    begin perform save_bill(json_build_object('amount', 10, 'supplier_id', sup, 'no_invoice_reason', r)::jsonb, '[]'); exception when others then failed := sqlerrm = 'bill.no_invoice_needs_slip'; end;
    if not failed then raise exception '% accepted at creation', r; end if;
  end loop;
  failed := false;
  begin perform declare_no_invoice(n, 'bogus', null); exception when others then failed := sqlerrm = 'bill.no_invoice_reason_unknown'; end;
  if not failed then raise exception 'unknown reason accepted'; end if;

  -- with a slip: accepted; leaves the list; a slip alone leaves it marked until declared; undo returns it
  reset role;
  insert into attachments (owner_type, owner_id, purpose, drive_file_id, file_name, shelter_id) values ('bill', n, 'payment_slip', 'zz-slip-1', 's.jpg', a);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  if not exists (select 1 from records_awaiting_document where record_id = n) then raise exception 'slip-only bill not marked'; end if;
  foreach r in array array['lost','damaged','never_issued'] loop
    perform declare_no_invoice(n, r, 'because');
    if exists (select 1 from records_awaiting_document where record_id = n) then raise exception '% did not leave the list', r; end if;
  end loop;
  select count(*) into c from bills where id = n and no_invoice_declared_by = u and no_invoice_note = 'because';
  if c <> 1 then raise exception 'who/when/note not recorded'; end if;
  perform undo_no_invoice(n);
  if not exists (select 1 from records_awaiting_document where record_id = n) then raise exception 'undo did not return it'; end if;
  if (select no_invoice_reason from bills where id = n) is not null then raise exception 'undo left the reason'; end if;

  -- a login lacking bills.correct is refused
  reset role;
  delete from role_permissions where role_id = rid and activity = 'bills.correct';
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  failed := false;
  begin perform declare_no_invoice(n, 'lost', null); exception when others then failed := sqlerrm = 'bill.correct_not_allowed'; end;
  if not failed then raise exception 'login without the card could declare'; end if;
  reset role;
  insert into role_permissions (role_id, activity, level, shelter_id) values (rid, 'bills.correct', 2, a);

  -- another shelter's header cannot declare or undo shelter A's bill
  perform set_config('request.headers', json_build_object('x-shelter-id', b)::text, true);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  failed := false;
  begin perform declare_no_invoice(n, 'history', null); exception when others then failed := true; end;
  if not failed then raise exception 'another shelter declared this bill'; end if;
  reset role;
  raise exception 'HARNESS OK noinv';
end $$;
