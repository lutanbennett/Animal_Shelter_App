-- consumer: none
-- #dlnkc t1. The UAT refresh re-points drive_link_checks.shelter_id in its shelter swap (worker/uat-refresh-plan.mjs);
-- the dead ids must move with their check, or the foreign key refuses the swap. Re-runnable.
alter table public.drive_dead_links drop constraint if exists drive_dead_links_shelter_id_fkey;
alter table public.drive_dead_links add constraint drive_dead_links_shelter_id_fkey
  foreign key (shelter_id) references public.drive_link_checks (shelter_id) on delete cascade on update cascade;
