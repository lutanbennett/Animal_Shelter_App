-- consumer: src/lib/enclosures/public.ts, src/lib/tags/links.ts, src/app/e/[id]/page.tsx, src/app/enclosures/EnclosureGrid.tsx, src/app/enclosures/[id]/EnclosureHub.tsx
-- An enclosure gets a short code ("E12") like a resident's "R-0042", so its QR tag carries a short address (#ecode).
-- Same pattern as residents (0045): a sequence feeding a column default, and a unique key per shelter (0383):
-- NULLS NOT DISTINCT so rows with no shelter still cannot repeat. The sequence is global (gaps are harmless; two shelters never share a number by accident).
-- Backfill: existing rows get codes in the order they were created. One pass, one nextval per row, so a shelter with hundreds of enclosures is fine.
-- public_enclosures gains three columns at the END (create or replace allows only that): short_code, and in_this_shelter, which is true when the
-- row belongs to the shelter the request names, so a code (unique per shelter, not globally) can be looked up without crossing shelters.
-- The uuid lookup is unchanged. Additive and re-runnable. Undo: re-run 0350's public_enclosures, drop the column, key and sequence.

create sequence if not exists enclosures_code_seq;
grant usage, select on sequence enclosures_code_seq to authenticated, service_role;

alter table enclosures add column if not exists short_code text;

do $$
declare r record;
begin
  for r in select id from enclosures where short_code is null order by created_at, id loop
    update enclosures set short_code = 'E' || nextval('enclosures_code_seq') where id = r.id;
  end loop;
end $$;

alter table enclosures alter column short_code set default ('E' || nextval('enclosures_code_seq'));
alter table enclosures alter column short_code set not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'enclosures_short_code_key' and conrelid = 'public.enclosures'::regclass) then
    alter table enclosures add constraint enclosures_short_code_key unique nulls not distinct (shelter_id, short_code);
  end if;
end $$;

create or replace view public_enclosures as
select
  e.id,
  e.name,
  e.name_th,
  z.name as zone_name,
  z.name_th as zone_name_th,
  coalesce(
    (select jsonb_agg(to_jsonb(c) order by c.name, c.resident_code)
       from private.resident_current_state s
       join public_resident_cards c on c.id = s.resident_id
       join residents r on r.id = s.resident_id
      where s.current_enclosure_id = e.id
        and r.id in (select resident_id from private.on_website)),
    '[]'::jsonb
  ) as residents,
  e.short_code,
  (e.shelter_id is not distinct from current_shelter_id()) as in_this_shelter
from enclosures e
join zones z on z.id = e.zone_id
where z.name <> 'Lifecycle';

grant select on public_enclosures to anon, authenticated, service_role;
revoke insert, update, delete, truncate, references, trigger on public_enclosures from anon, authenticated;

notify pgrst, 'reload schema';
