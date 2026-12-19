-- NOTE (#wrtst t3): mentions shelter scoping but sets no request.jwt.claims with role=anon, so it proves nothing about anon (CLAUDE.md, Database migrations).
-- #bphfl t7 (0540): a login holding only medical.visits reads the invoice pages of a bill naming a visit, and nothing else.
-- Run: node scripts/run-harness.mjs supabase/harness/visit_invoice_pages.sql   (passes by raising 'HARNESS OK visit invoice pages')
-- request.jwt.claims is set with role=authenticated on every probe, so is_trusted_caller() is false and the shelter scope applies.
begin;
do $$
declare u uuid; sh uuid; rid uuid; v uuid; b1 uuid; b2 uuid; b3 uuid; v2 uuid; n int; fid text;
begin
  select b.id, bl.clinic_visit_id, b.shelter_id into b1, v, sh
    from bills b join bill_lines bl on bl.bill_id = b.id
    where bl.clinic_visit_id is not null and b.voided_at is null order by b.created_at limit 1;
  if b1 is null then raise exception 'dev has no bill naming a visit to test against'; end if;
  select b.id into b2 from bills b where b.shelter_id = sh and b.id <> b1
    and not exists (select 1 from bill_lines l where l.bill_id = b.id and l.clinic_visit_id is not null) limit 1;
  if b2 is null then raise exception 'dev has no second bill'; end if;
  select id into u from auth.users where email is not null order by created_at limit 1;
  delete from public.user_roles where user_id = u;
  insert into public.roles (shelter_id, key, name, kind) values (sh, 'zz_vip_visit', 'ZZ visit only', 'custom') returning id into rid;
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'medical.visits', 2, sh);
  insert into public.user_roles (user_id, role_id, shelter_id) values (u, rid, sh);
  insert into public.attachments (owner_type, owner_id, purpose, drive_file_id, file_name, shelter_id) values
    ('bill', b1, 'bill', 'zz-vip-1', 'a.jpg', sh), ('bill', b2, 'bill', 'zz-vip-2', 'b.jpg', sh);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  select count(*) into n from attachments where drive_file_id = 'zz-vip-1';
  if n <> 1 then raise exception 'visit login cannot read the pages of the bill naming its visit'; end if;
  select count(*) into n from attachments where drive_file_id = 'zz-vip-2';
  if n <> 0 then raise exception 'visit login read another bill''s file'; end if;
  select count(*) into n from bills; if n <> 0 then raise exception 'visit login reads bill figures'; end if;
  select count(*) into n from bill_lines; if n <> 0 then raise exception 'visit login reads bill lines'; end if;
  reset role;

  -- no visit card: nothing
  delete from public.role_permissions where role_id = rid;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n from attachments where drive_file_id = 'zz-vip-1';
  if n <> 0 then raise exception 'a login with no card read a bill page'; end if;
  reset role;

  -- a voided bill's pages go too
  insert into public.role_permissions (role_id, activity, level, shelter_id) values (rid, 'medical.visits', 2, sh);
  update bills set voided_at = now(), void_reason = 'zz harness' where id = b1;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n from attachments where drive_file_id = 'zz-vip-1';
  if n <> 0 then raise exception 'voided bill pages still read'; end if;
  reset role;
  raise exception 'HARNESS OK visit invoice pages';
end $$;
rollback;
