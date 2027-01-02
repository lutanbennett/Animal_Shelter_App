-- consumer: src/lib/projects/queries.ts, src/app/projects/actions.ts, src/app/projects/[id]/page.tsx
--
-- #prlnk t1: a project can name the origin it belongs to. The link is by id, so renaming either side keeps it.
-- on delete set null: removing an origin leaves the project, with no origin. Archiving is an update and leaves the link as is.
-- The guard is a SECURITY INVOKER trigger: the origin must be one this login can read (group_origins' own select policy, 0609)
-- AND in the project's shelter. It grants nothing; it only refuses. It checks only when origin_id is set or changed, so the
-- set-null of a deleted origin and every other save pass untouched. No new policy: the column is saved through
-- project_folders_update_perm (has_permission('projects.folders'), 0149), the save that already carries the project's info.
-- Re-runnable. TO UNDO: drop the trigger, the function and the column.

alter table public.project_folders
  add column if not exists origin_id uuid references public.group_origins (id) on delete set null;
comment on column public.project_folders.origin_id is 'The origin this project belongs to (0691, #prlnk). Optional; same shelter; set null when the origin is deleted.';
create index if not exists project_folders_origin_id_idx on public.project_folders (origin_id) where origin_id is not null;

create or replace function public.project_folders_origin_same_shelter()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.origin_id is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.origin_id is not distinct from old.origin_id and new.shelter_id is not distinct from old.shelter_id then
    return new;
  end if;
  if not exists (
    select 1 from public.group_origins o
    where o.id = new.origin_id and o.shelter_id is not distinct from new.shelter_id
  ) then
    raise exception 'project_origin_other_shelter' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists project_folders_origin_same_shelter on public.project_folders;
create trigger project_folders_origin_same_shelter
  before insert or update on public.project_folders
  for each row execute function public.project_folders_origin_same_shelter();

notify pgrst, 'reload schema';
