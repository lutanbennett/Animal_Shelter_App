-- Rollback harness for 0637 (CR-54). Dev only; passes by raising 'HARNESS OK 0637'.
--   node scripts/run-harness.mjs supabase/harness/0637_website_draft_allowed_keys_harness.sql
begin;
do $h$
declare u uuid := gen_random_uuid(); r uuid; sid uuid := (select id from shelters order by created_at limit 1); failed boolean; ok uuid;
begin
  insert into auth.users (id, email) values (u, 'h-0637@example.invalid');
  insert into roles (key, name, kind, shelter_id) values ('h_0637', 'h', 'custom', sid) returning id into r;
  insert into role_permissions (role_id, activity, level, shelter_id) values (r, 'website.propose', 2, sid), (r, 'website.approve', 2, sid);
  insert into user_roles (user_id, role_id, shelter_id) values (u, r, sid);
  perform set_config('request.headers', json_build_object('x-shelter-id', sid)::text, true);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);

  ok := propose_website_draft('site_content', 'site', '{"tagline":"hello"}'::jsonb);
  if ok is null then raise exception 'FAIL 1: a form key was refused'; end if;

  declare k text; begin
    foreach k in array array['hero_drive_file_id','stocktaking_food_enabled','featured_resident_id','hidden_public_pages'] loop
      failed := false;
      begin perform propose_website_draft('site_content', 'site', jsonb_build_object('tagline','x', k, 'zz'));
      exception when sqlstate '22023' then failed := true; end;
      if not failed then raise exception 'FAIL 2: extra key % was accepted', k; end if;
    end loop;
  end;

  failed := false;
  begin perform propose_website_draft('site_pages', 'about', '{"title":"t","body":"b","slug":"x"}'::jsonb);
  exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'FAIL 3: extra page key accepted'; end if;

  -- a draft stored before the fix with an extra key is refused at approval
  reset role;
  update website_drafts set patch = '{"hero_drive_file_id":"zz"}'::jsonb where id = ok;
  set local role authenticated;
  failed := false;
  begin perform approve_website_draft(ok);
  exception when sqlstate '22023' then failed := true; end;
  if not failed then raise exception 'FAIL 4: approval applied an extra key'; end if;

  raise exception 'HARNESS OK 0637';
end $h$;
rollback;
