-- consumer: src/app/admin/website/actions.ts
--
-- CR-54 (#crshd t20): a website draft could carry ANY column of site_content / site_pages, and approving it wrote them all
-- (hero/logo/page-photo Drive ids that the public-photo rule then publishes, the stocktaking switches, hidden pages, ...).
-- Each target now has an explicit list of the columns a draft may set: exactly what the website form sends
-- (siteContentPatch and proposeSitePage in src/app/admin/website/actions.ts). It is enforced in BOTH functions, so a draft
-- already stored with an extra key is refused when approved, not applied. Cards unchanged: website.propose / website.approve.
-- ALSO FIXED HERE: propose_website_draft still said on conflict (target, row_key), but 0389 made the key (shelter_id, target, row_key),
-- so every proposal failed with 42P10 on dev. It now names the shelter and conflicts on the real key.
-- Re-runnable. To undo: re-run 0367's propose_website_draft and 0432's approve_website_draft.

create or replace function website_draft_allowed_keys(p_target text)
returns text[]
language sql immutable
as $$
  select case p_target
    when 'site_content' then array[
      'tagline','hero_eyebrow','hero_place','hero_heading','colour_scheme','footer_name','meta_title','share_description',
      'hero_alt','visiting_hours','contact_email','contact_address','registration_text',
      'gift_split_year','gift_split_unit','gift_split_food','gift_split_vet','gift_split_sterilisation','gift_split_running',
      'contact_phone','contact_line','preferred_channels','facebook_url','instagram_url','x_url','messenger_url',
      'contact_map_url','whatsapp_number','labels']
    when 'site_pages' then array['title','body']
    else array[]::text[]
  end
$$;

create or replace function propose_website_draft(p_target text, p_row_key text, p_patch jsonb)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare v_id uuid; k text;
begin
  if not (select has_permission('website.propose')) then
    raise exception 'website.propose_not_allowed' using errcode = '42501';
  end if;
  if p_target not in ('site_content', 'site_pages') then
    raise exception 'website.draft_table_invalid' using errcode = '22023';
  end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then
    raise exception 'website.draft_key_not_allowed' using errcode = '22023';
  end if;
  for k in select jsonb_object_keys(p_patch) loop
    if not (k = any (website_draft_allowed_keys(p_target))) then
      raise exception 'website.draft_key_not_allowed' using errcode = '22023';
    end if;
  end loop;
  insert into website_drafts (shelter_id, target, row_key, patch, proposed_by)
  values ((select current_shelter_id()), p_target, p_row_key, p_patch, (select auth.uid()))
  on conflict (shelter_id, target, row_key) do update
    set patch = excluded.patch, proposed_by = excluded.proposed_by, proposed_at = now()
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function approve_website_draft(p_id uuid)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  d website_drafts;
  k text;
  v_sets text := '';
begin
  if not (select has_permission('website.approve')) then
    raise exception 'website.approve is required to publish a website change' using errcode = '42501';
  end if;
  select * into d from website_drafts where id = p_id and shelter_id = (select current_shelter_id());
  if not found then return false; end if;
  for k in select jsonb_object_keys(d.patch) loop
    if not (k = any (website_draft_allowed_keys(d.target))) or not exists (
         select 1 from information_schema.columns c
          where c.table_schema = 'public' and c.table_name = d.target and c.column_name = k) then
      raise exception 'column % cannot be set by a draft on %', k, d.target using errcode = '22023';
    end if;
    v_sets := v_sets || format('%I = (select %I from jsonb_populate_record(null::%I, $1)), ', k, k, d.target);
  end loop;
  if v_sets <> '' then
    if d.target = 'site_content' then
      execute 'update site_content set ' || v_sets || 'updated_at = now(), updated_by = $2 where id and shelter_id = $3'
        using d.patch, (select auth.uid()), d.shelter_id;
    else
      execute 'update site_pages set ' || v_sets || 'updated_at = now(), updated_by = $2 where slug = $3 and shelter_id = $4'
        using d.patch, (select auth.uid()), d.row_key, d.shelter_id;
    end if;
  end if;
  delete from website_drafts where id = p_id and shelter_id = d.shelter_id;
  return true;
end;
$$;

revoke all on function website_draft_allowed_keys(text) from public, anon;
grant execute on function website_draft_allowed_keys(text) to authenticated, service_role;
revoke all on function propose_website_draft(text, text, jsonb) from public, anon;
grant execute on function propose_website_draft(text, text, jsonb) to authenticated, service_role;
revoke all on function approve_website_draft(uuid) from public, anon;
grant execute on function approve_website_draft(uuid) to authenticated, service_role;

notify pgrst, 'reload schema';
