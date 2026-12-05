-- consumer: src/lib/site/content.ts, src/app/page.tsx, src/app/adopt/PublicFooter.tsx, src/app/adopt/SitePageView.tsx, src/app/admin/website/actions.ts, src/app/admin/website/SiteSettingsForm.tsx
--
-- #hrotx, the rest: three more things a visitor reads about THIS shelter that only a release could change. The footer's
-- name line (footerOrgName, "{shelter} Foundation"), the window / search-result title (home.metaTitle, which named Mae
-- Wang and Chiang Mai) and the share description (home.shareFallback, same). Same pattern as 0481: one column per
-- language, all nullable, null or blank = today's dictionary string, chosen PER FIELD and per language. The shelter
-- replaces the WHOLE line (widen, never narrow). Also registers these six AND the three hero fields 0481 added in
-- translatable_labels (0166) so a Thai draft is queued the ordinary way. Additive and re-runnable; columns appended
-- to the end of public_site_content. To undo: re-run 0481's view, delete the nine translatable_labels rows, drop the six columns.

alter table site_content
  add column if not exists footer_name text,
  add column if not exists footer_name_th text,
  add column if not exists meta_title text,
  add column if not exists meta_title_th text,
  add column if not exists share_description text,
  add column if not exists share_description_th text;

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
  hero_heading_th,
  footer_name,
  footer_name_th,
  meta_title,
  meta_title_th,
  share_description,
  share_description_th
from site_content
where (select is_trusted_caller()) or shelter_id = (select current_shelter_id());

grant select on public_site_content to anon, authenticated, service_role;

insert into translatable_labels (table_name, column_name, th_column, label_group, optional) values
  ('site_content', 'hero_eyebrow', 'hero_eyebrow_th', 'website', false),
  ('site_content', 'hero_place', 'hero_place_th', 'website', false),
  ('site_content', 'hero_heading', 'hero_heading_th', 'website', false),
  ('site_content', 'footer_name', 'footer_name_th', 'website', false),
  ('site_content', 'meta_title', 'meta_title_th', 'website', false),
  ('site_content', 'share_description', 'share_description_th', 'website', false)
on conflict (table_name, column_name) do update
  set th_column = excluded.th_column, label_group = excluded.label_group, optional = excluded.optional;

notify pgrst, 'reload schema';
