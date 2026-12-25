-- consumer: src/app/maintenance/actions.ts, src/lib/maintenance/queries.ts, src/app/maintenance/MaintenanceForm.tsx, src/app/maintenance/MaintenanceBoard.tsx
-- #jbplc: a job may name a typed place ("the truck", "front gate") instead of an enclosure or zone.
-- zone_id was already nullable (0001); only maintenance_before_write() refused a job with no zone.
-- Policies are card-based (has_permission) and never read zone_id, so they see these jobs unchanged.

alter table maintenance add column if not exists place_text text;

alter table maintenance drop constraint if exists maintenance_place_text_len;
alter table maintenance add constraint maintenance_place_text_len
  check (place_text is null or char_length(btrim(place_text)) between 1 and 120);

create or replace function public.maintenance_before_write()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status
     and (select auth.uid()) is not null
     and not (select has_permission('maintenance.progress')) then
    raise exception 'Moving a job on needs the Move a job on permission.' using errcode = '42501';
  end if;

  if new.enclosure_id is not null then
    select zone_id into new.zone_id from enclosures where id = new.enclosure_id;
  end if;

  if new.zone_id is null and new.place_text is null then
    raise exception 'A maintenance job needs an enclosure, a zone or a typed place.';
  end if;

  if new.status = 'Completed' then
    new.date_completed := coalesce(new.date_completed, shelter_today());
  else
    new.date_completed := null;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

alter table maintenance drop constraint if exists maintenance_has_a_place;
alter table maintenance add constraint maintenance_has_a_place
  check (enclosure_id is not null or zone_id is not null or place_text is not null) not valid;
alter table maintenance validate constraint maintenance_has_a_place;
