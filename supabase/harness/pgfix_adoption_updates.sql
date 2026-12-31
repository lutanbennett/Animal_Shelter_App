-- #pgfix t9, t10, t13 (0678): logins holding exactly one card, real request.jwt.claims. Rolls back.
-- Run: node scripts/run-harness.mjs supabase/harness/pgfix_adoption_updates.sql   (passes by raising 'HARNESS OK pgfix')
begin;
do $$
declare
  sh uuid; u uuid; role_id_ uuid; res uuid; upd uuid; a_news uuid; a_plain uuid; n int; failed boolean; k text;
begin
  select id into sh from public.shelters order by created_at, id limit 1;
  select id into u from auth.users where email is not null order by created_at limit 1;
  perform set_config('request.headers', json_build_object('x-shelter-id', sh)::text, true);
  delete from public.user_roles where user_id = u;   -- rolled back with everything else

  insert into public.residents (name, resident_code, shelter_id) values ('ZZ pgfix', 'ZZPG-1', sh) returning id into res;
  insert into public.adoption_updates (resident_id, received_on, note, shelter_id) values (res, current_date, 'staff note', sh) returning id into upd;
  insert into public.attachments (owner_type, owner_id, sub_folder, drive_file_id, file_name, shelter_id, adoption_update_id)
    values ('resident', res, 'x', 'zzpg-news', 'n.jpg', sh, upd) returning id into a_news;
  insert into public.attachments (owner_type, owner_id, sub_folder, drive_file_id, file_name, shelter_id)
    values ('resident', res, 'Shelter', 'zzpg-plain', 's.jpg', sh) returning id into a_plain;

  foreach k in array array['none', 'view_residents', 'adoption_news'] loop
    reset role;
    delete from public.user_roles where user_id = u;
    insert into public.roles (shelter_id, key, name, kind) values (sh, 'zz_pg_' || k, 'ZZ ' || k, 'custom') returning id into role_id_;
    if k <> 'none' then
      insert into public.role_cards (role_id, card, position, shelter_id) values (role_id_, k, 1, sh);
    end if;
    insert into public.user_roles (user_id, role_id, shelter_id) values (u, role_id_, sh);
    set local role authenticated;
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);

    select count(*) into n from public.adoption_updates where id = upd;
    if n <> (case when k = 'none' then 0 else 1 end) then raise exception '% reads % updates', k, n; end if;

    failed := false;
    begin
      update public.adoption_updates set note = note where id = upd;
      get diagnostics n = row_count;
      failed := n = 0;
    exception when others then failed := true; end;
    if failed <> (k <> 'adoption_news') then raise exception '% update refused=%', k, failed; end if;

    -- A photo that did not come with an update: refused to all three.
    failed := false;
    begin perform public.delete_resident_photo(a_plain); exception when insufficient_privilege then failed := true; end;
    if not failed then raise exception '% deleted an ordinary photo', k; end if;

    failed := false;
    begin perform public.delete_resident_photo(a_news); exception when insufficient_privilege then failed := true; end;
    if failed <> (k <> 'adoption_news') then raise exception '% news photo refused=%', k, failed; end if;
  end loop;

  delete from public.adoption_updates where id = upd;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'adoption_news could not delete the update'; end if;
  reset role;
  select count(*) into n from public.attachments where id = a_plain;
  if n <> 1 then raise exception 'the ordinary photo is gone'; end if;

  raise exception 'HARNESS OK pgfix';
end $$;
rollback;
