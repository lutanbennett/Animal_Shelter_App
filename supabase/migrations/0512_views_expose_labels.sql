-- consumer: none yet (the readers in src/ and worker/ move onto `labels` in the app stream that follows; see docs/decisions/2026-12-10-views-expose-labels.md)
--
-- #mulng, migration 3. Every view and RPC that still hands out a `*_th` column also hands out `labels jsonb`,
-- in the shape src/lib/i18n/labels.ts reads: { "<english output column of THIS view>": { "<language>": text } }.
-- So a reader asks labelIn(row.labels, "enclosure_name", locale), and a third language is a key, never a column.
--
-- ADDITIVE ONLY. Every existing output, including each `*_th`, stays, in place; `labels` is appended as the last column.
-- Nothing is dropped, so no live page can break on apply. Re-runnable (create or replace).
-- labels is null, not '{}', when the row has no text in any other language.
-- Only the columns each view already exposes are carried: a public view never shows another column's labels.
-- my_permissions(): what it RETURNS gains role.labels. What it DECIDES is untouched (the Admin flag and the cards).
-- label_translations(): left as it is (two Thai columns); label_translations_for(p_lang) is the language-keyed form.
-- To undo, in a new file: re-create each view from its 0xxx definition without `labels`, drop the two functions' new parts.

-- One place that tidies a built `labels` object: keeps only the columns that carry some text, null when none do.
create or replace function private.labels_keep(p_labels jsonb)
returns jsonb
language sql
immutable
as $$
  select nullif(
    coalesce((select jsonb_object_agg(e.key, e.value)
                from jsonb_each(coalesce(p_labels, '{}'::jsonb)) e
               where jsonb_typeof(e.value) = 'object' and e.value <> '{}'::jsonb), '{}'::jsonb),
    '{}'::jsonb)
$$;

-- private functions get no execute by default here (see approved_translations): the definers that run the views and my_permissions() need it.
revoke all on function private.labels_keep(jsonb) from public;
grant execute on function private.labels_keep(jsonb) to anon, authenticated, service_role, rls_definer;

-- ---------------------------------------------------------------------------
-- The views
-- ---------------------------------------------------------------------------

create or replace view public.immunization_next_due with (security_invoker = on) as
SELECT DISTINCT ON (ir.resident_id, ir.immunization_type_id) ir.resident_id,
    ir.immunization_type_id,
    it.name AS immunization_type_name,
    it.interval_months,
    ir.date_administered AS last_administered,
        CASE
            WHEN it.interval_months IS NOT NULL THEN (ir.date_administered + ((it.interval_months || ' months'::text)::interval))::date
            ELSE NULL::date
        END AS next_due_date,
    it.name_th AS immunization_type_name_th,
    private.labels_keep(jsonb_build_object('immunization_type_name', it.labels -> 'name')) AS labels
   FROM immunization_records ir
     JOIN immunization_types it ON it.id = ir.immunization_type_id
  WHERE ir.archived_at IS NULL
  ORDER BY ir.resident_id, ir.immunization_type_id, ir.date_administered DESC;

create or replace view public.medication_list_medications as
SELECT id,
    name,
    dose_unit,
    label_drive_file_id,
    name_th,
    private.labels_keep(jsonb_build_object('name', m.labels -> 'name')) AS labels
   FROM medication m
  WHERE ( SELECT has_permission('medical.prescriptions'::text, 'read'::text) AS has_permission);

create or replace view public.medication_list_residents as
SELECT r.id,
    r.name,
    r.thai_name,
    r.profile_photo_drive_file_id,
    s.current_status,
    e.id AS enclosure_id,
    e.name AS enclosure_name,
    e.name_th AS enclosure_name_th,
    z.name AS zone_name,
    z.name_th AS zone_name_th,
    z.colour AS zone_colour,
    private.labels_keep(jsonb_build_object('enclosure_name', e.labels -> 'name', 'zone_name', z.labels -> 'name')) AS labels
   FROM residents r
     LEFT JOIN private.resident_current_state s ON s.resident_id = r.id
     LEFT JOIN enclosures e ON e.id = s.current_enclosure_id
     LEFT JOIN zones z ON z.id = e.zone_id
  WHERE ( SELECT has_permission('medical.prescriptions'::text, 'read'::text) AS has_permission);

create or replace view public.picker_diet_types as
SELECT id,
    name,
    unit,
    name_th,
    private.labels_keep(jsonb_build_object('name', d.labels -> 'name')) AS labels
   FROM diet_types d
  WHERE ( SELECT has_permission('stock.diets'::text, 'read'::text) AS has_permission) OR ( SELECT has_permission('resident.register'::text) AS has_permission) OR ( SELECT has_permission('medical.diet'::text, 'read'::text) AS has_permission);

create or replace view public.picker_diets as
SELECT id,
    name,
    name_th,
    is_standard,
    private.labels_keep(jsonb_build_object('name', d.labels -> 'name')) AS labels
   FROM diets d
  WHERE ( SELECT has_permission('stock.diets'::text, 'read'::text) AS has_permission) OR ( SELECT has_permission('resident.register'::text) AS has_permission) OR ( SELECT has_permission('medical.diet'::text, 'read'::text) AS has_permission);

create or replace view public.picker_enclosures as
SELECT e.id,
    e.name,
    e.name_th,
    e.zone_id,
    e.capacity,
    e.sort_order,
    private.labels_keep(jsonb_build_object('name', e.labels -> 'name')) AS labels
   FROM enclosures e
     JOIN zones z ON z.id = e.zone_id
  WHERE z.name <> 'Lifecycle'::text AND (( SELECT has_permission('facility.enclosures'::text, 'read'::text) AS has_permission) OR ( SELECT has_permission('resident.register'::text) AS has_permission) OR ( SELECT has_permission('placement.move'::text) AS has_permission));

create or replace view public.picker_immunization_types as
SELECT id,
    name,
    is_mandatory,
    interval_months,
    name_th,
    private.labels_keep(jsonb_build_object('name', i.labels -> 'name')) AS labels
   FROM immunization_types i
  WHERE ( SELECT has_permission('medical.immunizations'::text, 'read'::text) AS has_permission) OR ( SELECT has_permission('reference.types'::text, 'read'::text) AS has_permission);

create or replace view public.picker_medications as
SELECT id,
    name,
    dose_unit,
    name_th,
    private.labels_keep(jsonb_build_object('name', m.labels -> 'name')) AS labels
   FROM medication m
  WHERE ( SELECT has_permission('stock.medications'::text, 'read'::text) AS has_permission) OR ( SELECT has_permission('medical.prescriptions'::text, 'read'::text) AS has_permission);

create or replace view public.picker_zones as
SELECT id,
    name,
    name_th,
    sort_order,
    colour,
    private.labels_keep(jsonb_build_object('name', z.labels -> 'name')) AS labels
   FROM zones z
  WHERE name <> 'Lifecycle'::text AND (( SELECT has_permission('facility.enclosures'::text, 'read'::text) AS has_permission) OR ( SELECT has_permission('resident.register'::text) AS has_permission) OR ( SELECT has_permission('placement.move'::text) AS has_permission));

create or replace view public.project_folder_summary with (security_invoker = on) as
SELECT id,
    parent_folder_id,
    top_level_category,
    name,
    name_th,
    summary,
    project_date,
    location,
    is_public,
    cover_attachment_id,
    drive_folder_id,
    created_at,
    updated_at,
    (( SELECT count(*) AS count
           FROM project_folders c
          WHERE c.parent_folder_id = f.id))::integer AS child_count,
    (( SELECT count(*) AS count
           FROM attachments a
          WHERE a.owner_type = 'project'::attachment_owner_type AND a.owner_id = f.id))::integer AS photo_count,
    COALESCE(( SELECT a.drive_file_id
           FROM attachments a
          WHERE a.id = f.cover_attachment_id), ( SELECT a.drive_file_id
           FROM attachments a
          WHERE a.owner_type = 'project'::attachment_owner_type AND a.owner_id = f.id
          ORDER BY a.sort_order, a.uploaded_at DESC
         LIMIT 1)) AS thumbnail_drive_file_id,
    private.labels_keep(jsonb_build_object('name', f.labels -> 'name')) AS labels
   FROM project_folders f;

create or replace view public.public_enclosures as
SELECT e.id,
    e.name,
    e.name_th,
    z.name AS zone_name,
    z.name_th AS zone_name_th,
    COALESCE(( SELECT jsonb_agg(to_jsonb(c.*) ORDER BY c.name, c.resident_code) AS jsonb_agg
           FROM private.resident_current_state s
             JOIN public_resident_cards c ON c.id = s.resident_id
             JOIN residents r ON r.id = s.resident_id
          WHERE s.current_enclosure_id = e.id AND (r.id IN ( SELECT on_website.resident_id
                   FROM private.on_website))), '[]'::jsonb) AS residents,
    e.short_code,
    NOT e.shelter_id IS DISTINCT FROM current_shelter_id() AS in_this_shelter,
    private.labels_keep(jsonb_build_object('name', e.labels -> 'name', 'zone_name', z.labels -> 'name')) AS labels
   FROM enclosures e
     JOIN zones z ON z.id = e.zone_id
  WHERE z.name <> 'Lifecycle'::text;

create or replace view public.public_impact_figures as
SELECT b.key,
    b.label,
    b.label_th,
    b.baseline_count,
    b.baseline_date,
    l.live_count,
    b.baseline_count + l.live_count AS total,
    b.since_year,
    private.labels_keep(jsonb_build_object('label', b.labels -> 'label')) AS labels
   FROM impact_baselines b
     CROSS JOIN LATERAL ( SELECT
                CASE b.key
                    WHEN 'animals_rehomed'::text THEN ( SELECT count(*)::integer AS count
                       FROM placement_history p
                      WHERE p.placement_type = 'Adopt'::placement_type AND shelter_date(p.start_date) > b.baseline_date)
                    WHEN 'community_dogs'::text THEN ( SELECT COALESCE(sum(o.dog_count), 0::bigint)::integer AS "coalesce"
                       FROM community_dog_outings o
                      WHERE o.outing_on > b.baseline_date)
                    WHEN 'villages_sterilised'::text THEN ( SELECT COALESCE(sum(o.sterilised_count), 0::bigint)::integer AS "coalesce"
                       FROM community_dog_outings o
                      WHERE o.sterilised AND o.outing_on > b.baseline_date)
                    ELSE 0
                END AS live_count) l
  WHERE b.baseline_count IS NOT NULL AND b.baseline_date IS NOT NULL AND b.show_on_website;

create or replace view public.public_projects as
SELECT id,
    top_level_category AS category,
    name AS title,
    name_th AS title_th,
    summary,
    project_date,
    location,
    COALESCE(project_date, created_at::date) AS sort_date,
    COALESCE(( SELECT a.drive_file_id
           FROM attachments a
          WHERE a.id = f.cover_attachment_id AND a.approved_at IS NOT NULL), ( SELECT a.drive_file_id
           FROM attachments a
          WHERE a.owner_type = 'project'::attachment_owner_type AND a.owner_id = f.id AND a.approved_at IS NOT NULL
          ORDER BY a.sort_order, a.uploaded_at
         LIMIT 1)) AS cover_drive_file_id,
    (( SELECT count(*) AS count
           FROM attachments a
          WHERE a.owner_type = 'project'::attachment_owner_type AND a.owner_id = f.id AND a.approved_at IS NOT NULL))::integer AS photo_count,
    private.approved_translations('project_folders'::text, id) AS translations,
    private.labels_keep(jsonb_build_object('title', f.labels -> 'name')) AS labels
   FROM project_folders f
  WHERE is_public = true AND parent_folder_id IS NOT NULL AND text_approval = 'public_ok'::text;

create or replace view public.public_resident_cards as
SELECT r.id,
    r.resident_code,
    r.name,
    r.thai_name,
    r.species,
    r.breed,
    r.sex,
    r.size,
    r.colour,
    r.is_desexed,
    r.estimated_age_years,
    r.age_estimated_on,
    r.intake_date,
    r.bio,
    r.temperament_notes,
        CASE
            WHEN (EXISTS ( SELECT 1
               FROM attachments a
              WHERE a.owner_type = 'resident'::attachment_owner_type AND a.owner_id = r.id AND a.drive_file_id = r.profile_photo_drive_file_id AND lower(btrim(COALESCE(a.sub_folder, ''::text), ' 	
'::text)) <> 'medical'::text AND COALESCE(a.media_kind, 'photo'::text) = 'photo'::text AND COALESCE(a.file_name, ''::text) !~* '[.](mp4|mov|m4v|webm|mkv|avi|3gp|mpg|mpeg|wmv)[[:space:]]*$'::text AND a.approval = 'public_ok'::text)) AND NOT (EXISTS ( SELECT 1
               FROM attachments a
              WHERE a.owner_type = 'resident'::attachment_owner_type AND a.owner_id = r.id AND a.drive_file_id = r.profile_photo_drive_file_id AND lower(btrim(COALESCE(a.sub_folder, ''::text), ' 	
'::text)) = 'medical'::text)) THEN r.profile_photo_drive_file_id
            ELSE NULL::text
        END AS profile_photo_drive_file_id,
    r.ready_for_adoption,
    r.is_public_visible,
    r.good_with_dogs,
    r.good_with_cats,
    r.good_with_children,
    r.energy_level,
    private.approved_translations('residents'::text, r.id) AS translations,
        CASE
            WHEN s.current_status = ANY (ARRAY['Adopted'::text, 'Deceased'::text]) THEN s.current_status
            ELSE 'Resident'::text
        END AS status,
    r.breed_th,
    r.colour_th,
    private.labels_keep(jsonb_build_object('breed', r.labels -> 'breed', 'colour', r.labels -> 'colour')) AS labels
   FROM residents r
     LEFT JOIN private.resident_current_state s ON s.resident_id = r.id
  WHERE r.shelter_id = current_shelter_id();

create or replace view public.public_resident_profiles as
SELECT id,
    name,
    species,
    breed,
    sex,
    ready_for_adoption,
    bio,
    temperament_notes,
    past_story_notes,
        CASE
            WHEN (EXISTS ( SELECT 1
               FROM attachments a
              WHERE a.owner_type = 'resident'::attachment_owner_type AND a.owner_id = r.id AND a.drive_file_id = r.profile_photo_drive_file_id AND lower(btrim(COALESCE(a.sub_folder, ''::text), ' 	
'::text)) <> 'medical'::text AND COALESCE(a.media_kind, 'photo'::text) = 'photo'::text AND COALESCE(a.file_name, ''::text) !~* '[.](mp4|mov|m4v|webm|mkv|avi|3gp|mpg|mpeg|wmv)[[:space:]]*$'::text AND a.approval = 'public_ok'::text)) AND NOT (EXISTS ( SELECT 1
               FROM attachments a
              WHERE a.owner_type = 'resident'::attachment_owner_type AND a.owner_id = r.id AND a.drive_file_id = r.profile_photo_drive_file_id AND lower(btrim(COALESCE(a.sub_folder, ''::text), ' 	
'::text)) = 'medical'::text)) THEN profile_photo_drive_file_id
            ELSE NULL::text
        END AS profile_photo_drive_file_id,
    estimated_age_years,
    intake_date,
    age_estimated_on,
    size,
    private.approved_translations('residents'::text, id) AS translations,
    good_with_dogs,
    good_with_cats,
    good_with_children,
    energy_level,
    colour,
    is_desexed,
    (EXISTS ( SELECT 1
           FROM immunization_records i
          WHERE i.resident_id = r.id AND i.archived_at IS NULL)) AS is_vaccinated,
    hook_line,
    ideal_home,
    microchip_number IS NOT NULL AS is_microchipped,
    breed_th,
    colour_th,
    private.labels_keep(jsonb_build_object('breed', r.labels -> 'breed', 'colour', r.labels -> 'colour')) AS labels
   FROM residents r
  WHERE (id IN ( SELECT on_website.resident_id
           FROM private.on_website)) AND text_approval = 'public_ok'::text AND (COALESCE(( SELECT s.current_status
           FROM private.resident_current_state s
          WHERE s.resident_id = r.id), 'Resident'::text) <> ALL (ARRAY['Deceased'::text, 'Adopted'::text]));

create or replace view public.public_site_content as
SELECT id,
    hero_drive_file_id,
    hero_alt,
    hero_alt_th,
    tagline,
    tagline_th,
    contact_email,
    contact_address,
    contact_phone,
    contact_line,
    contact_map_url,
    facebook_url,
    instagram_url,
    messenger_url,
    whatsapp_number,
    x_url,
    visiting_hours,
    visiting_hours_th,
    featured_resident_id,
    preferred_channels,
    donate_photo_drive_file_id,
    donate_photo_alt,
    donate_photo_alt_th,
    foster_photo_drive_file_id,
    foster_photo_alt,
    foster_photo_alt_th,
    volunteer_photo_drive_file_id,
    volunteer_photo_alt,
    volunteer_photo_alt_th,
    about_photo_drive_file_id,
    about_photo_alt,
    about_photo_alt_th,
    registration_text,
    registration_text_th,
    contact_address_th,
    gift_split_year,
    gift_split_unit,
    gift_split_food,
    gift_split_vet,
    gift_split_sterilisation,
    gift_split_running,
    hidden_public_pages,
    logo_drive_file_id,
    hero_eyebrow,
    hero_eyebrow_th,
    hero_place,
    hero_place_th,
    hero_heading,
    hero_heading_th,
    footer_name,
    footer_name_th,
    meta_title,
    meta_title_th,
    share_description,
    share_description_th,
    colour_scheme,
    private.labels_keep(jsonb_build_object('hero_alt', site_content.labels -> 'hero_alt', 'tagline', site_content.labels -> 'tagline', 'visiting_hours', site_content.labels -> 'visiting_hours', 'donate_photo_alt', site_content.labels -> 'donate_photo_alt', 'foster_photo_alt', site_content.labels -> 'foster_photo_alt', 'volunteer_photo_alt', site_content.labels -> 'volunteer_photo_alt', 'about_photo_alt', site_content.labels -> 'about_photo_alt', 'registration_text', site_content.labels -> 'registration_text', 'contact_address', site_content.labels -> 'contact_address', 'hero_eyebrow', site_content.labels -> 'hero_eyebrow', 'hero_place', site_content.labels -> 'hero_place', 'hero_heading', site_content.labels -> 'hero_heading', 'footer_name', site_content.labels -> 'footer_name', 'meta_title', site_content.labels -> 'meta_title', 'share_description', site_content.labels -> 'share_description')) AS labels
   FROM site_content
  WHERE ( SELECT is_trusted_caller() AS is_trusted_caller) OR shelter_id = (( SELECT current_shelter_id() AS current_shelter_id));

create or replace view public.public_site_content_photos as
SELECT id,
    drive_file_id,
    alt,
    sort_order,
    alt_th,
    private.labels_keep(jsonb_build_object('alt', site_content_photos.labels -> 'alt')) AS labels
   FROM site_content_photos;

create or replace view public.resident_list_view with (security_invoker = on) as
SELECT r.id AS resident_id,
    r.name,
    r.thai_name,
    r.other_names,
    r.species,
    r.breed,
    s.current_status,
    e.id AS enclosure_id,
    e.name AS enclosure_name,
    z.id AS zone_id,
    z.name AS zone_name,
    z.internal AS zone_internal,
    r.resident_code,
    e.name_th AS enclosure_name_th,
    z.name_th AS zone_name_th,
    z.colour AS zone_colour,
    private.labels_keep(jsonb_build_object('enclosure_name', e.labels -> 'name', 'zone_name', z.labels -> 'name')) AS labels
   FROM residents r
     LEFT JOIN private.resident_current_state s ON s.resident_id = r.id
     LEFT JOIN enclosures e ON e.id = s.current_enclosure_id
     LEFT JOIN zones z ON z.id = e.zone_id;

create or replace view public.resident_who_and_where as
SELECT r.id,
    r.name,
    r.thai_name,
    r.resident_code,
    r.species,
    r.sex,
    r.profile_photo_drive_file_id,
    s.current_status,
    e.id AS enclosure_id,
    e.name AS enclosure_name,
    e.name_th AS enclosure_name_th,
    z.id AS zone_id,
    z.name AS zone_name,
    z.name_th AS zone_name_th,
    z.colour AS zone_colour,
    private.labels_keep(jsonb_build_object('enclosure_name', e.labels -> 'name', 'zone_name', z.labels -> 'name')) AS labels
   FROM residents r
     LEFT JOIN private.resident_current_state s ON s.resident_id = r.id
     LEFT JOIN enclosures e ON e.id = s.current_enclosure_id
     LEFT JOIN zones z ON z.id = e.zone_id
  WHERE ( SELECT private.works_with_residents() AS works_with_residents);

create or replace view public.special_diet_list as
SELECT rd.id AS resident_diet_id,
    r.id AS resident_id,
    r.name,
    r.thai_name,
    r.profile_photo_drive_file_id,
    s.current_status,
    e.id AS enclosure_id,
    e.name AS enclosure_name,
    e.name_th AS enclosure_name_th,
    z.name AS zone_name,
    z.name_th AS zone_name_th,
    t.id AS diet_type_id,
    dd.name AS diet_name,
    COALESCE(NULLIF(btrim(di.serving_unit), ''::text), t.unit) AS diet_unit,
    rd.meals_per_day,
    di.qty_per_serving *
        CASE COALESCE(r.size, 'Medium'::resident_size)
            WHEN 'Small'::resident_size THEN dd.servings_small
            WHEN 'Large'::resident_size THEN dd.servings_large
            ELSE dd.servings_medium
        END * COALESCE(rd.portion_factor, 1::numeric) AS daily_quantity,
    rd.notes,
    COALESCE(( SELECT array_agg(ro.key ORDER BY ro.sort_order) AS array_agg
           FROM resident_diet_rounds x
             JOIN rounds ro ON ro.id = x.round_id
          WHERE x.resident_diet_id = rd.id), ARRAY[]::text[]) AS round_keys,
    z.colour AS zone_colour,
    dd.name_th AS diet_name_th,
    dd.id AS diet_id,
    t.name AS ingredient_name,
    t.name_th AS ingredient_name_th,
    private.labels_keep(jsonb_build_object('enclosure_name', e.labels -> 'name', 'zone_name', z.labels -> 'name', 'diet_name', dd.labels -> 'name', 'ingredient_name', t.labels -> 'name')) AS labels
   FROM resident_diets rd
     JOIN diets dd ON dd.id = rd.diet_id
     JOIN diet_ingredients di ON di.diet_id = dd.id
     JOIN diet_types t ON t.id = di.diet_type_id
     JOIN residents r ON r.id = rd.resident_id
     LEFT JOIN private.resident_current_state s ON s.resident_id = r.id
     LEFT JOIN enclosures e ON e.id = s.current_enclosure_id
     LEFT JOIN zones z ON z.id = e.zone_id
  WHERE dd.is_standard = false AND rd.start_date <= shelter_today() AND (rd.end_date IS NULL OR rd.end_date >= shelter_today()) AND ( SELECT has_permission('medical.diet'::text, 'read'::text) AS has_permission);

create or replace view public.stock_diet_types as
SELECT id,
    name,
    unit,
    stock_on_hand,
    stock_counted_at,
    reorder_lead_days,
    safety_stock,
    sort_order,
    name_th,
    private.labels_keep(jsonb_build_object('name', d.labels -> 'name')) AS labels
   FROM diet_types d
  WHERE ( SELECT has_permission('stock.count'::text) AS has_permission) OR ( SELECT has_permission('stock.delivery'::text) AS has_permission) OR ( SELECT has_permission('stock.purchasing'::text) AS has_permission);

create or replace view public.stock_medications as
SELECT id,
    name,
    dose_unit,
    stock_on_hand,
    stock_counted_at,
    reorder_lead_days,
    safety_stock,
    label_drive_file_id,
    sort_order,
    name_th,
    private.labels_keep(jsonb_build_object('name', m.labels -> 'name')) AS labels
   FROM medication m
  WHERE ( SELECT has_permission('stock.count'::text) AS has_permission) OR ( SELECT has_permission('stock.delivery'::text) AS has_permission) OR ( SELECT has_permission('stock.purchasing'::text) AS has_permission);

create or replace view public.vaccination_due with (security_invoker = on) as
SELECT r.id AS resident_id,
    r.name AS resident_name,
    it.id AS immunization_type_id,
    it.name AS immunization_type_name,
    it.name_th AS immunization_type_name_th,
    it.interval_months,
    lr.last_administered,
        CASE
            WHEN lr.last_administered IS NOT NULL AND it.interval_months IS NOT NULL THEN (lr.last_administered + ((it.interval_months || ' months'::text)::interval))::date
            ELSE NULL::date
        END AS next_due_date,
    lr.last_administered IS NULL AS never_given,
    it.interval_months IS NOT NULL AS has_interval,
    lr.last_administered IS NULL OR it.interval_months IS NOT NULL AND (lr.last_administered + ((it.interval_months || ' months'::text)::interval))::date < CURRENT_DATE AS is_overdue,
    private.labels_keep(jsonb_build_object('immunization_type_name', it.labels -> 'name')) AS labels
   FROM residents r
     JOIN resident_current_state s ON s.resident_id = r.id
     CROSS JOIN immunization_types it
     LEFT JOIN LATERAL ( SELECT max(ir.date_administered) AS last_administered
           FROM immunization_records ir
          WHERE ir.resident_id = r.id AND ir.immunization_type_id = it.id AND ir.archived_at IS NULL) lr ON true
  WHERE (s.current_status <> ALL (ARRAY['Deceased'::text, 'Adopted'::text])) AND (it.is_mandatory OR lr.last_administered IS NOT NULL);

-- Grants: create or replace keeps each view's existing grants; these restate them (idempotent) so nothing here depends on that.
grant select on public.immunization_next_due to authenticated, service_role;
grant select on public.medication_list_medications to authenticated, service_role;
grant select on public.medication_list_residents to authenticated, service_role;
grant select on public.picker_diet_types to authenticated, service_role;
grant select on public.picker_diets to authenticated, service_role;
grant select on public.picker_enclosures to authenticated, service_role;
grant select on public.picker_immunization_types to authenticated, service_role;
grant select on public.picker_medications to authenticated, service_role;
grant select on public.picker_zones to authenticated, service_role;
grant select on public.project_folder_summary to authenticated, service_role;
grant select on public.public_enclosures to anon, authenticated, service_role;
grant select on public.public_impact_figures to anon, authenticated, service_role;
grant select on public.public_projects to anon, authenticated, service_role;
grant select on public.public_resident_cards to anon, authenticated, service_role;
grant select on public.public_resident_profiles to anon, authenticated, service_role;
grant select on public.public_site_content to anon, authenticated, service_role;
grant select on public.public_site_content_photos to anon, authenticated, service_role;
grant select on public.resident_list_view to authenticated, service_role;
grant select on public.resident_who_and_where to authenticated, service_role;
grant select on public.special_diet_list to authenticated, service_role;
grant select on public.stock_diet_types to authenticated, service_role;
grant select on public.stock_medications to authenticated, service_role;
grant select on public.vaccination_due to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- my_permissions(): the role object also carries its labels. Same body as before otherwise, nothing about who may do what moved.
-- ---------------------------------------------------------------------------
create or replace function public.my_permissions()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  with mine as (
    select r.*, ur.is_main, ur.created_at as held_since
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
     where ur.user_id = (select auth.uid())
       and ur.archived_at is null
       and public.role_row_live(ur.starts_on, ur.ends_on)
  ),
  main as (select * from mine order by is_main desc, held_since limit 1),
  wide as (
    select
      bool_or(mine.is_admin) as is_admin,
      jsonb_agg(key order by is_main desc, held_since) as role_keys
    from mine
  )
  select jsonb_build_object(
    'role', jsonb_build_object(
      'key', m.key, 'name', m.name, 'name_th', m.name_th, 'kind', m.kind,
      'home_path', m.home_path,
      'labels', private.labels_keep(jsonb_build_object('name', m.labels -> 'name'))
    ),
    'roles', w.role_keys,
    'is_admin', w.is_admin,
    'permissions', case
      when w.is_admin
        then (select coalesce(jsonb_object_agg(a.key, 2), '{}'::jsonb) from public.permission_activities a)
      else (select coalesce(jsonb_object_agg(x.activity, x.level), '{}'::jsonb)
              from (select rp.activity, max(rp.level) as level
                      from public.role_permissions rp
                     where rp.role_id in (select id from mine)
                     group by rp.activity) x)
    end
  )
  from main m, wide w;
$function$;

-- ---------------------------------------------------------------------------
-- label_translations_for(p_lang): the language-keyed form of label_translations().
-- One row per label for ONE language, with the language's own text and draft as `text` / `draft_text`, so a third language
-- is a different argument, not two more columns. Same gate and same sources as label_translations() (0509).
-- ---------------------------------------------------------------------------
create or replace function public.label_translations_for(p_lang text)
returns table(
  table_name text, row_id text, column_name text, label_group text, optional boolean,
  source_text text, lang text, text text, seen_source_text text, status text,
  draft_text text, draft_source_text text, draft_proposed_at timestamptz, draft_proposed_by uuid,
  draft_proposed_by_name text)
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  l record;
begin
  if not ((select has_permission('translations.view')) or (select has_permission('translations.manage', 'read'))) then
    return;
  end if;

  for l in select * from translatable_labels order by translatable_labels.label_group,
                                                   translatable_labels.table_name loop
    return query execute format(
      'select %1$L::text, x.id::text, %2$L::text, %4$L::text, %5$L::boolean,
              x.%6$I::text, %3$L::text, nullif(btrim(x.labels -> %2$L ->> %3$L), '''')::text, s.source_text,
              case
                when nullif(btrim(x.labels -> %2$L ->> %3$L), '''') is null then
                  case when (d.labels ->> %3$L) is not null then ''proposed''
                       when %5$L::boolean then ''as_typed''
                       else ''missing'' end
                when s.source_text is distinct from x.%6$I then ''stale''
                else ''current''
              end,
              (d.labels ->> %3$L)::text, d.source_text, d.proposed_at, d.proposed_by,
              case when d.proposed_by is null then null else (select coalesce(nullif(u.raw_user_meta_data ->> ''full_name'', ''''), nullif(u.raw_user_meta_data ->> ''name'', ''''), nullif(split_part(u.email, ''@'', 1), ''''))::text from auth.users u where u.id = d.proposed_by) end
         from %7$I x
         left join label_sources s
           on s.table_name = %1$L and s.row_id = x.id::text and s.column_name = %2$L
         left join label_drafts d
           on d.table_name = %1$L and d.row_id = x.id::text and d.column_name = %2$L
        where nullif(btrim(x.%6$I), '''') is not null',
      l.table_name, l.column_name, p_lang, l.label_group, l.optional,
      l.column_name, l.table_name);
  end loop;
end;
$function$;

revoke all on function public.label_translations_for(text) from public, anon;
grant execute on function public.label_translations_for(text) to authenticated, service_role;

-- Ownership stays with rls_definer (create or replace keeps it; said again because the text does not show it).
alter view public.medication_list_medications owner to rls_definer;
alter view public.medication_list_residents owner to rls_definer;
alter view public.picker_diet_types owner to rls_definer;
alter view public.picker_diets owner to rls_definer;
alter view public.picker_enclosures owner to rls_definer;
alter view public.picker_immunization_types owner to rls_definer;
alter view public.picker_medications owner to rls_definer;
alter view public.picker_zones owner to rls_definer;
alter view public.public_enclosures owner to rls_definer;
alter view public.public_impact_figures owner to rls_definer;
alter view public.public_projects owner to rls_definer;
alter view public.public_resident_cards owner to rls_definer;
alter view public.public_resident_profiles owner to rls_definer;
alter view public.public_site_content owner to rls_definer;
alter view public.public_site_content_photos owner to rls_definer;
alter view public.resident_who_and_where owner to rls_definer;
alter view public.special_diet_list owner to rls_definer;
alter view public.stock_diet_types owner to rls_definer;
alter view public.stock_medications owner to rls_definer;
alter function public.my_permissions() owner to rls_definer;
alter function public.label_translations_for(text) owner to rls_definer;
