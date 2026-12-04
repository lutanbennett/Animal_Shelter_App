-- consumer: src/lib/site/content.ts, src/app/page.tsx, src/app/admin/website/actions.ts, src/app/admin/website/SiteSettingsForm.tsx
--
-- #hrotx: a shelter must be able to change the words of its own hero without a release. The eyebrow ("{shelter} Foundation"), the
-- place line ("Chiang Mai, Thailand") and the headline were fixed in the dictionaries; only the tagline was editable. One column per
-- language, as tagline / tagline_th already are. All six are nullable: null (or blank) means "show today's dictionary string", chosen
-- PER FIELD and per language, so a shelter that fills only English keeps the translated Thai. Additive and re-runnable. Columns are
-- appended to the end of public_site_content (create or replace view cannot reorder). Drafts (0315) take any real column, so the
-- approval path needs no change. To undo: re-run 0430 and drop the six columns.

alter table site_content
  add column if not exists hero_eyebrow text,
  add column if not exists hero_eyebrow_th text,
  add column if not exists hero_place text,
  add column if not exists hero_place_th text,
  add column if not exists hero_heading text,
  add column if not exists hero_heading_th text;

create or replace view public_site_content as
select
  id,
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
  hero_heading_th
from site_content
where (select is_trusted_caller()) or shelter_id = (select current_shelter_id());

grant select on public_site_content to anon, authenticated, service_role;

notify pgrst, 'reload schema';
