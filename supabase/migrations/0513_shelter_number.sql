-- consumer: none
--
-- A short permanent number for each shelter (#tgdom), so a printed tag can read tg.cooperjaidee.org/<number>/e/E12.
-- A tag's short code is unique per shelter, not globally (0470), so the shelter has to be somewhere in the address; a number
-- costs two characters where a name would cost ten, and a short address is a QR code that scans (docs/decisions/2026-12-06-kennel-tag-artwork.md).
--
-- PERMANENT AND NEVER REUSED: it is printed on plates that cannot be reprinted. It comes from a sequence, so a deleted shelter's
-- number is never handed out again, and a trigger refuses to change one once set. Lanna is 1; any others are numbered by age.
-- Nothing reads it yet; the tag routes will. resolve_shelter_by_number() is executable by service_role only, like 0382's resolvers.
-- Re-runnable. To undo: drop function resolve_shelter_by_number(integer); drop trigger shelters_number_fixed on shelters;
-- drop function shelters_number_fixed(); alter table shelters drop column number; drop sequence shelter_number_seq.

create sequence if not exists shelter_number_seq;
grant usage, select on sequence shelter_number_seq to service_role;

alter table shelters add column if not exists number integer;

do $$
begin
  -- Lanna first, so it is 1; then everything else by age. Only rows with no number yet, so a second run changes nothing.
  update shelters set number = nextval('shelter_number_seq') where id = (select id from shelters where key = 'lanna' and number is null);
  update shelters s set number = nextval('shelter_number_seq')
  from (select id from shelters where number is null order by created_at, id) o
  where s.id = o.id and s.number is null;
end $$;

alter table shelters alter column number set default nextval('shelter_number_seq');
alter table shelters alter column number set not null;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'shelters_number_key') then
    alter table shelters add constraint shelters_number_key unique (number);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'shelters_number_positive') then
    alter table shelters add constraint shelters_number_positive check (number > 0);
  end if;
end $$;

create or replace function shelters_number_fixed() returns trigger
language plpgsql security invoker set search_path = public, pg_temp as $$
begin
  if new.number is distinct from old.number then
    raise exception 'a shelter''s number is printed on tags and cannot change';
  end if;
  return new;
end $$;

drop trigger if exists shelters_number_fixed on shelters;
create trigger shelters_number_fixed before update on shelters
  for each row execute function shelters_number_fixed();

-- The number in a tag address -> the shelter, or null. An archived shelter (0428) resolves to nothing, as its host does.
create or replace function resolve_shelter_by_number(p_number integer) returns uuid
language sql stable security invoker set search_path = public, pg_temp as $$
  select id from shelters where number = p_number and archived_at is null
$$;
revoke all on function resolve_shelter_by_number(integer) from public, anon, authenticated;
grant execute on function resolve_shelter_by_number(integer) to service_role;
