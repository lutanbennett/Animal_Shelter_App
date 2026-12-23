-- consumer: src/app/admin/origins/page.tsx, src/app/admin/origins/actions.ts, src/app/admin/origins/[id]/page.tsx, src/app/residents/new/page.tsx
--
-- #ostry t5: archive an origin. It drops out of the intake picker and stays readable wherever a resident's origin shows.
-- Same shape as suppliers and contacts (archived_at, archived_by). No new policy and no function: group_origins' update policy
-- already asks has_permission('reference.origins') (0609), so archiving and restoring are ordinary updates under the edit_origins card.
-- Re-runnable. TO UNDO: drop the two columns.

alter table public.group_origins add column if not exists archived_at timestamptz;
alter table public.group_origins add column if not exists archived_by uuid references auth.users (id) on delete set null;
comment on column public.group_origins.archived_at is 'Set when the origin is archived (0611): hidden from the intake picker, still shown on its residents. Null = active.';

notify pgrst, 'reload schema';
