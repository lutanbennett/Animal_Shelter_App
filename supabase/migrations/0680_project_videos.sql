-- consumer: src/app/api/projects/[id]/videos/start/route.ts, src/app/api/projects/[id]/videos/finish/route.ts
--
-- #pjvid t1: a project folder takes videos. docs/decisions/2026-12-31-project-videos.md.
--   1. attachments_approval_stamp (0674's body, one condition wider): a project VIDEO waits for approval like a picture.
--      No back-fill: no route could add a project video before this file.
--   2. video_uploads can carry a project's upload (owner_kind 'project' + project_folder_id), as 0609 did for origins.
--   3. public_projects (0663's body): cover and photo count skip videos, so an approved video never reaches the website.
--      public_project_photos already takes only picture file names. File access reads these two views, so it follows.
-- No card, no role, no grant added. Re-runnable.
-- TO UNDO: restore attachments_approval_stamp() from 0674 and public_projects from 0663, drop the column and restore 0609's check.

create or replace function attachments_approval_stamp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.private_only_at := null;
    new.private_only_by := null;
    -- 0217's approve-on-save for a script, a publisher and an approver is gone (0346). Only files that are not website photos stay approved.
    if (new.owner_type::text not in ('resident', 'event', 'group_origin')
        and not (new.owner_type::text = 'project' and (coalesce(new.file_name, '') ~* '\.(jpe?g|png|webp|heic|heif|gif)$' or new.media_kind = 'video')))
       or lower(btrim(coalesce(new.sub_folder, ''))) = 'medical' then
      new.approved_at := now();
      new.approved_by := auth.uid();
    else
      new.approved_at := null;
      new.approved_by := null;
    end if;
    return new;
  end if;

  if new.approved_at is distinct from old.approved_at or new.approved_by is distinct from old.approved_by
     or new.private_only_at is distinct from old.private_only_at or new.private_only_by is distinct from old.private_only_by then
    if auth.uid() is not null and not coalesce((select can_approve_photos()), false) then
      raise exception 'You do not have permission to approve a photo';
    end if;

    if new.approved_at is not null and new.private_only_at is not null then
      raise exception 'A photo is either Public ok or Private only, not both';
    end if;

    if new.private_only_at is not null and old.private_only_at is null then
      new.private_only_at := now();
      new.private_only_by := auth.uid();
      new.approved_at := null;
      new.approved_by := null;
    elsif new.approved_at is not null and old.approved_at is null then
      new.approved_at := now();
      new.approved_by := auth.uid();
      new.private_only_at := null;
      new.private_only_by := null;
    else
      if new.approved_at is null then new.approved_by := null;
      else new.approved_at := old.approved_at; new.approved_by := old.approved_by; end if;
      if new.private_only_at is null then new.private_only_by := null;
      else new.private_only_at := old.private_only_at; new.private_only_by := old.private_only_by; end if;
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function attachments_approval_stamp() from public, anon, authenticated;

alter table public.video_uploads add column if not exists project_folder_id uuid references public.project_folders (id) on delete cascade;
alter table public.video_uploads drop constraint if exists video_uploads_owner_kind_check;
alter table public.video_uploads add constraint video_uploads_owner_kind_check check (
  owner_kind in ('resident', 'reel', 'group_origin', 'project')
  and (owner_kind <> 'resident' or resident_id is not null)
  and (owner_kind <> 'group_origin' or origin_id is not null)
  and (owner_kind <> 'project' or project_folder_id is not null)
);
comment on column public.video_uploads.project_folder_id is 'The project folder a project upload belongs to (0680). Null for every other owner_kind.';

create or replace view public.public_projects as
SELECT id,
    top_level_category AS category,
    name AS title,
    summary,
    project_date,
    location,
    COALESCE(project_date, (created_at)::date) AS sort_date,
    COALESCE(( SELECT a.drive_file_id
           FROM attachments a
          WHERE ((a.id = f.cover_attachment_id) AND (a.approved_at IS NOT NULL) AND (coalesce(a.media_kind::text, 'photo') <> 'video'))), ( SELECT a.drive_file_id
           FROM attachments a
          WHERE ((a.owner_type = 'project'::attachment_owner_type) AND (a.owner_id = f.id) AND (a.approved_at IS NOT NULL) AND (coalesce(a.media_kind::text, 'photo') <> 'video'))
          ORDER BY a.sort_order, a.uploaded_at
         LIMIT 1)) AS cover_drive_file_id,
    (( SELECT count(*) AS count
           FROM attachments a
          WHERE ((a.owner_type = 'project'::attachment_owner_type) AND (a.owner_id = f.id) AND (a.approved_at IS NOT NULL) AND (coalesce(a.media_kind::text, 'photo') <> 'video'))))::integer AS photo_count,
    private.approved_translations('project_folders'::text, id) AS translations,
    private.labels_keep(jsonb_build_object('title', (labels -> 'name'::text))) AS labels,
    project_date_precision
   FROM project_folders f
  WHERE ((is_public = true) AND (parent_folder_id IS NOT NULL) AND (text_approval = 'public_ok'::text));

alter view public.public_projects owner to rls_definer;
revoke all on public.public_projects from public, anon, authenticated, service_role;
grant select, maintain on public.public_projects to authenticated;
grant insert, select, update, delete, truncate, references, trigger, maintain on public.public_projects to service_role;
grant select on public.public_projects to anon;

notify pgrst, 'reload schema';
