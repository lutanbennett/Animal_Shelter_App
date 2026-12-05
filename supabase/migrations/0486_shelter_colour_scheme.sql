-- consumer: src/lib/site/theme.ts, src/lib/site/content.ts, src/app/layout.tsx, src/app/admin/website/actions.ts, src/app/admin/website/SiteSettingsForm.tsx
--
-- #thmcl: a shelter chooses the colours of its own public pages from a short list of ready-made themes. Stored where the
-- rest of a shelter's website choices already live (site_content, 0481 / 0484), so the Settings -> Website form keeps its one
-- write path. One nullable text column: the theme's key (the keys are in src/lib/site/theme.ts and the colours in
-- globals.css, each measured against WCAG AA by scripts/check-theme-contrast.mjs). Null = the standard palette, so every
-- shelter looks exactly as it does today until it picks. The shape check is only "a short lowercase word", NOT a list of
-- keys, so adding a theme later never needs a migration; the app ignores a key it does not know and shows the standard palette.
--
-- public_site_content is restated with the one appended column, same WHERE as 0430 / 0481 / 0484 (the request's own shelter,
-- or a trusted caller). Additive and re-runnable.
-- To undo: re-run 0484's view, then drop the constraint and the column.

alter table site_content
  add column if not exists colour_scheme text;

alter table site_content drop constraint if exists site_content_colour_scheme_shape;
alter table site_content
  add constraint site_content_colour_scheme_shape check (colour_scheme is null or colour_scheme ~ '^[a-z]{1,24}$');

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
  share_description_th,
  colour_scheme
from site_content
where (select is_trusted_caller()) or shelter_id = (select current_shelter_id());

grant select on public_site_content to anon, authenticated, service_role;
