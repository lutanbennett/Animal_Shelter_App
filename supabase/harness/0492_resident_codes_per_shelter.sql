-- #rcode: per-shelter resident codes. Rolls back. Run: node scripts/run-harness.mjs supabase/harness/0492_resident_codes_per_shelter.sql
-- Runs as the trusted caller (no jwt claims), so it proves the numbering, NOT anon scoping; lookup scoping is measured separately
-- (decision 2026-12-06-resident-codes-per-shelter.md) with claims role=anon and an x-shelter-id header.
begin;
do $$
declare a uuid; b uuid; ra uuid; rb uuid; c text; before_n int; n int;
begin
  select count(*) into before_n from residents where resident_code is not null;
  insert into shelters (key, name) values ('zz-rcode-a', 'ZZ rcode A') returning id into a;
  insert into shelters (key, name) values ('zz-rcode-b', 'ZZ rcode B') returning id into b;
  -- a new shelter starts at 1
  insert into residents (name, species, shelter_id) values ('zz a1', 'Dog', a) returning resident_code into c;
  if c <> 'R-0001' then raise exception 'first resident of a new shelter got %', c; end if;
  -- two shelters holding the same code at once
  insert into residents (name, species, shelter_id) values ('zz b1', 'Dog', b) returning resident_code into c;
  if c <> 'R-0001' then raise exception 'second shelter first resident got %', c; end if;
  if (select count(*) from residents where resident_code = 'R-0001' and shelter_id in (a, b)) <> 2 then raise exception 'two shelters do not both hold R-0001'; end if;
  -- the lookup the card does, scoped by shelter, returns the right animal each time
  if (select name from residents where resident_code = 'R-0001' and shelter_id = b) <> 'zz b1' then raise exception 'wrong animal for B'; end if;
  insert into residents (name, species, shelter_id) values ('zz a2', 'Dog', a) returning resident_code into c;
  if c <> 'R-0002' then raise exception 'second resident got %', c; end if;
  -- past 9,999: grows, never truncates
  update shelters set next_resident_number = 9999 where id = a;
  insert into residents (name, species, shelter_id) values ('zz a9999', 'Dog', a) returning resident_code into c;
  if c <> 'R-9999' then raise exception 'got %', c; end if;
  insert into residents (name, species, shelter_id) values ('zz a10000', 'Dog', a) returning resident_code into c;
  if c <> 'R-10000' then raise exception 'ten-thousandth got % (truncated?)', c; end if;
  insert into residents (name, species, shelter_id) values ('zz a10001', 'Dog', a) returning resident_code into c;
  if c <> 'R-10001' then raise exception 'got %', c; end if;
  -- a hand-set code the counter would reach is skipped, not a unique violation
  insert into residents (name, species, shelter_id, resident_code) values ('zz hand', 'Dog', b, 'R-0002');
  insert into residents (name, species, shelter_id) values ('zz b3', 'Dog', b) returning resident_code into c;
  if c <> 'R-0003' then raise exception 'collision not skipped: %', c; end if;
  -- no existing code changed and every existing shelter has a counter past its own highest code
  if (select count(*) from shelters s where exists (select 1 from residents r where r.shelter_id = s.id and r.resident_code ~ '^R-[0-9]{1,15}$'
        and substr(r.resident_code, 3)::bigint >= s.next_resident_number and s.key not like 'zz-rcode-%')) <> 0 then raise exception 'a counter sits at or below an existing code'; end if;
  select count(*) into n from residents where resident_code is not null and shelter_id not in (a, b);
  raise exception 'HARNESS OK rcode (existing coded rows outside the harness: % of % before)', n, before_n;
end $$;
