-- consumer: src/lib/events/public.ts, src/lib/events/staff.ts, src/lib/events/form.ts, src/app/management/events/actions.ts, src/app/events/EventCard.tsx, src/app/events/[id]/page.tsx, scripts/check-public-views.mjs
--
-- #evart t2: a fundraising event gets a time of day and a map link.
--   start_time / end_time  nullable `time` (wall-clock at the venue, no zone: an event happens where it is). Existing events stay valid.
--   map_url                nullable http(s) link drawn as "Get directions". No coordinates, no embedded map, no key (same shape as 0164).
-- The public view gains the three columns at its end; create or replace keeps its owner and grants (0600). Re-runnable.

alter table public.fundraising_events add column if not exists start_time time;
alter table public.fundraising_events add column if not exists end_time time;
alter table public.fundraising_events add column if not exists map_url text;
alter table public.fundraising_events drop constraint if exists fundraising_events_map_url_check;
alter table public.fundraising_events add constraint fundraising_events_map_url_check check (map_url is null or map_url ~* '^https?://');

create or replace view public.public_fundraising_events as
SELECT id,
    title,
    summary,
    description,
    event_date,
    end_date,
    location,
    status,
    social_links,
    ( SELECT a.id
           FROM public_appeals a
          WHERE (a.id = e.appeal_id)) AS appeal_id,
    ( SELECT p.id
           FROM public_projects p
          WHERE (p.id = e.project_folder_id)) AS project_folder_id,
    ( SELECT att.drive_file_id
           FROM (fundraising_event_photos p
             JOIN attachments att ON ((att.id = p.attachment_id)))
          WHERE ((p.event_id = e.id) AND p.is_cover AND (NOT p.is_meme) AND (att.owner_type = 'event'::attachment_owner_type) AND (att.owner_id = e.id) AND (att.approved_at IS NOT NULL) AND (att.file_name ~* '\.(jpe?g|png|webp|heic|heif|gif)$'::text))) AS cover_drive_file_id,
    published_at,
    private.approved_translations('fundraising_events'::text, id) AS translations,
    start_time,
    end_time,
    map_url
   FROM fundraising_events e
  WHERE (published AND (status <> 'cancelled'::text) AND (text_approval = 'public_ok'::text));

alter view public.public_fundraising_events owner to rls_definer;
grant select, maintain on public.public_fundraising_events to authenticated;
grant insert, select, update, delete, truncate, references, trigger, maintain on public.public_fundraising_events to service_role;
grant select on public.public_fundraising_events to anon;
