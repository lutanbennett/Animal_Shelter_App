-- A holder of exactly the tax_pack card reads receipts of its own shelter, and cannot write one. Rolled back.
begin;
do $$
declare v_shelter uuid; v_user uuid; v_role uuid; v_seen int; v_total int; v_upd int;
begin
  select r.shelter_id into v_shelter from donation_receipts r group by 1 order by count(*) desc limit 1;
  if v_shelter is null then raise exception 'HARNESS no donation receipt to read'; end if;
  select count(*) into v_total from donation_receipts where shelter_id = v_shelter;
  select u.id into v_user from auth.users u where not exists (select 1 from user_roles x where x.user_id = u.id) limit 1;
  if v_user is null then raise exception 'HARNESS no spare login'; end if;
  perform set_config('request.headers', json_build_object('x-shelter-id', v_shelter)::text, true);
  insert into roles (key, name, shelter_id, kind) values ('harness_taxpack', 'harness taxpack', v_shelter, 'custom') returning id into v_role;
  insert into role_cards (role_id, card) values (v_role, 'tax_pack');
  insert into user_roles (user_id, role_id, shelter_id, is_main) values (v_user, v_role, v_shelter, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', v_shelter)::text, true);
  set local role authenticated;
  if not has_permission('reports.finance', 'read') or not has_permission('reports.expenses', 'read') then
    raise exception 'HARNESS the card does not apply its activities';
  end if;
  if has_permission('donation.receipt') or has_permission('reports.finance') then raise exception 'HARNESS the card grants too much'; end if;
  select count(*) into v_seen from donation_receipts;
  update donation_receipts set sent_at = now(); get diagnostics v_upd = row_count;
  reset role;
  raise exception 'HARNESS OK seen % of % updated %', v_seen, v_total, v_upd;
end $$;
rollback;
