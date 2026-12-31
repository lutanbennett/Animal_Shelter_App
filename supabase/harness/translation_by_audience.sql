-- #lngav t4 (0676): website text follows the website list, staff text the app list, and switching a language off keeps its
-- translations. Run through the Management API on dev; rolls back. It raises on the first failed assertion.
-- It runs the console's own function under a product admin's claims; the text updates run as a trusted caller, so it
-- proves nothing about anon or row scoping.
begin;
do $$
declare
  v_s uuid := (select id from shelters where key = 'lanna');
  v_claims text := json_build_object('sub', (select user_id from product_admins limit 1), 'role', 'authenticated', 'aal', 'aal2')::text;
  v_hdr text;
  r uuid;
  m uuid;
  got text;
begin
  v_hdr := json_build_object('x-shelter-id', v_s)::text;
  r := (select id from residents where shelter_id = v_s limit 1);
  m := (select id from maintenance where shelter_id = v_s limit 1);
  delete from translations where (row_id = r and column_name = 'bio') or (row_id = m and column_name = 'title');

  perform set_config('request.headers', v_hdr, true);
  perform set_config('request.jwt.claims', v_claims, true);
  perform product_admin_set_shelter_languages(v_s, array['en','th','my'], array['en','th','lo']);
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.headers', v_hdr, true);
  update residents set bio = 'Harness bio one' where id = r;
  update maintenance set title = 'Harness job one' where id = m;

  select string_agg(target_lang, ',' order by target_lang) into got from translations where row_id = r and column_name = 'bio';
  if got <> 'lo,th' then raise exception 'website text targets %, wanted lo,th', got; end if;
  select string_agg(target_lang, ',' order by target_lang) into got from translations where row_id = m and column_name = 'title';
  if got <> 'my,th' then raise exception 'staff text targets %, wanted my,th', got; end if;

  update translations set text = 'lao words', status = 'approved' where row_id = r and column_name = 'bio' and target_lang = 'lo';
  perform set_config('request.jwt.claims', v_claims, true);
  perform product_admin_set_shelter_languages(v_s, array['en','th'], array['en','th']);
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.headers', v_hdr, true);
  if not exists (select 1 from translations where row_id = r and target_lang = 'lo' and dormant and text = 'lao words' and status = 'approved') then
    raise exception 'switching a language off did not keep its translation as dormant';
  end if;
  if exists (select 1 from private.translation_queue q where q.row_id = r and q.target_lang = 'lo') then
    raise exception 'a dormant row is still in the queue';
  end if;

  update residents set bio = 'Harness bio two' where id = r;
  if not exists (select 1 from translations where row_id = r and target_lang = 'lo' and dormant and text = 'lao words'
                    and status = 'stale' and source_text = 'Harness bio two') then
    raise exception 'editing the text lost or did not age the switched-off translation';
  end if;

  perform set_config('request.jwt.claims', v_claims, true);
  perform product_admin_set_shelter_languages(v_s, array['en','th','my'], array['en','th','lo']);
  if not exists (select 1 from translations where row_id = r and target_lang = 'lo' and not dormant and text = 'lao words') then
    raise exception 'switching the language on did not bring its translation back';
  end if;
  perform * from private.waiting_counts_for(v_s);
end $$;
rollback;
