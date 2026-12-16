-- Proves 0549 (#bphfl t9): expense_month_only() counts a month-only bill's payment slips. Rolls back.
-- Sets request.jwt.claims so the card guard really runs: the login holds only reports.expenses, at read.
begin;
do $$
declare
  v_shelter uuid := (select shelter_id from roles where is_admin and shelter_id is not null limit 1);
  v_uid uuid := gen_random_uuid(); v_role uuid; v_kind uuid; v_with uuid; v_without uuid; a int; b int;
begin
  perform set_config('request.headers', json_build_object('x-shelter-id', v_shelter)::text, true);
  insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values (v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'harness-0549@example.invalid', '{}', '{}', now(), now());
  insert into roles (key, name, kind, shelter_id) values ('h0549', 'h0549', 'custom', v_shelter) returning id into v_role;
  insert into role_permissions (role_id, activity, level, shelter_id) values (v_role, 'reports.expenses', 1, v_shelter);
  insert into user_roles (user_id, role_id, shelter_id) values (v_uid, v_role, v_shelter);
  select id into v_kind from bill_kinds where shelter_id = v_shelter limit 1;
  insert into bills (bill_date, bill_period, date_precision, amount, no_name_on_receipt, added_by, shelter_id)
    values (null, '2031-03-01', 'month', 10, true, v_uid, v_shelter) returning id into v_with;
  insert into bills (bill_date, bill_period, date_precision, amount, no_name_on_receipt, added_by, shelter_id)
    values (null, '2031-03-01', 'month', 20, true, v_uid, v_shelter) returning id into v_without;
  insert into bill_lines (bill_id, position, kind_id, amount, shelter_id) values (v_with, 1, v_kind, 10, v_shelter), (v_without, 1, v_kind, 20, v_shelter);
  insert into attachments (owner_type, owner_id, drive_file_id, file_name, purpose, shelter_id)
    values ('bill', v_with, 'x-slip', 's.jpg', 'payment_slip', v_shelter), ('bill', v_without, 'x-receipt', 'r.jpg', 'bill', v_shelter);
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select max(payment_slip_count) filter (where bill_id = v_with), max(payment_slip_count) filter (where bill_id = v_without)
    into a, b from expense_month_only('2031-03-01', '2031-03-01');
  reset role;
  raise exception 'RESULT with=% without=%', a, b;
end $$;
rollback;
