-- consumer: src/lib/residents/card.ts, src/lib/residents/code-search.ts, src/lib/residents/export.ts, src/lib/tags/links.ts, src/lib/tags/origin.ts
--
-- #rcode. Resident codes are numbered PER SHELTER. Until now every shelter drew from the one sequence residents_resident_number_seq (0045), so a
-- second shelter's first animal would have been R-9638 or wherever Lanna had got to. Lutan, 2026-12-06: "I am fine if the R can be re-used per
-- shelter, support calls will tell us which shelter they are from". So every shelter starts at R-0001, no prefix letters.
--
--  1. shelters.next_resident_number: the next number to issue, default 1, so a NEW shelter's first animal is R-0001.
--  2. Existing shelters are seeded from their OWN highest code of the form R-<digits> (+1), so no existing code changes. Codes of any other
--     shape (R-L5GXN, CP-REHOME, D-0004 exist on dev) are ignored by the seed; the loop in the trigger skips any code already taken.
--  3. A BEFORE INSERT trigger issues the code (the column default is dropped, because a default cannot see an explicit shelter_id). The counter
--     is bumped with update ... returning, whose row lock serialises concurrent inserts. A sequence per shelter would be dynamic DDL.
--  4. Pad to four while it fits and let it grow: R-0001 ... R-9999, R-10000. Postgres lpad TRUNCATES on the right (lpad('10000',4,'0') is '1000',
--     measured on dev 2026-12-06), so the old default would have issued the ten-thousandth animal R-1000: an unintelligible unique violation,
--     or, if that R-1000 belonged to another shelter, a silently wrong code.
--  5. residents_resident_number_seq is LEFT IN PLACE, not dropped here. It is still used for a resident with no shelter (shelter_id null),
--     which has no counter to draw from; everything with a shelter no longer touches it.
--
-- No card, role or permission is involved. Re-runnable. To undo: re-run 0045's default and drop the trigger.

alter table shelters add column if not exists next_resident_number bigint not null default 1 check (next_resident_number >= 1);

update shelters s
set next_resident_number = greatest(
  s.next_resident_number,
  coalesce((select max(substr(r.resident_code, 3)::bigint) + 1
            from residents r
            where r.shelter_id = s.id and r.resident_code ~ '^R-[0-9]{1,15}$'), 1));

create or replace function resident_code_for(n bigint) returns text
language sql immutable
as $$ select 'R-' || case when n < 10000 then lpad(n::text, 4, '0') else n::text end $$;

create or replace function assign_resident_code() returns trigger
language plpgsql security definer set search_path = public
as $$
declare n bigint;
begin
  if new.resident_code is not null then return new; end if;
  if new.shelter_id is null then
    new.resident_code := resident_code_for(nextval('residents_resident_number_seq'));
    return new;
  end if;
  loop
    update shelters set next_resident_number = next_resident_number + 1
    where id = new.shelter_id returning next_resident_number - 1 into n;
    if n is null then raise exception 'shelter % does not exist', new.shelter_id; end if;
    new.resident_code := resident_code_for(n);
    exit when not exists (select 1 from residents where shelter_id = new.shelter_id and resident_code = new.resident_code);
  end loop;
  return new;
end $$;

revoke all on function assign_resident_code() from public, anon, authenticated;
revoke all on function resident_code_for(bigint) from public, anon, authenticated;

alter table residents alter column resident_code drop default;
drop trigger if exists residents_assign_code on residents;
create trigger residents_assign_code before insert on residents for each row execute function assign_resident_code();
