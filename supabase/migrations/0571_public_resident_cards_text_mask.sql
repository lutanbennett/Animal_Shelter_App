-- consumer: src/app/r/[code]/page.tsx
-- Restores the text mask 0343 put on public_resident_cards (bio, temperament_notes,
-- translations only when text_approval = 'public_ok'). 0391 restated the view from an older
-- copy and dropped it; 0512 carried that forward. Everything else is 0512's, verbatim.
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
    CASE WHEN r.text_approval = 'public_ok'::text THEN r.bio ELSE NULL::text END AS bio,
    CASE WHEN r.text_approval = 'public_ok'::text THEN r.temperament_notes ELSE NULL::text END AS temperament_notes,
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
    CASE WHEN r.text_approval = 'public_ok'::text THEN private.approved_translations('residents'::text, r.id) ELSE NULL::jsonb END AS translations,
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

grant select on public.public_resident_cards to anon, authenticated, service_role;
alter view public.public_resident_cards owner to rls_definer;
