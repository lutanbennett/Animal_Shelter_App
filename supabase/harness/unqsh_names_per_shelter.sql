-- Proves the 0656 index rules for two shelters and nothing else. It runs as the database owner, so row security does
-- not apply: it proves NOTHING about what anon or a signed-in login can see.
begin;
do $$
declare
  a uuid; b uuid; kind text := 'temple';
begin
  select id into a from public.shelters order by created_at limit 1;
  select id into b from public.shelters where id <> a order by created_at limit 1;
  if a is null or b is null then raise exception 'fixtures missing (two shelters)'; end if;

  -- diet type name
  insert into public.diet_types (shelter_id, name) values (a, 'zz-0656 rice');
  insert into public.diet_types (shelter_id, name) values (b, 'zz-0656 rice');
  begin
    insert into public.diet_types (shelter_id, name) values (a, 'zz-0656 rice');
    raise exception 'diet type: a duplicate within one shelter was accepted';
  exception when unique_violation then null;
  end;

  -- live community place name (case and spaces ignored)
  insert into public.community_places (shelter_id, name, kind) values (a, 'zz-0656 Wat', kind);
  insert into public.community_places (shelter_id, name, kind) values (b, 'zz-0656 Wat', kind);
  begin
    insert into public.community_places (shelter_id, name, kind) values (b, '  ZZ-0656 WAT ', kind);
    raise exception 'place: a duplicate within one shelter was accepted';
  exception when unique_violation then null;
  end;

  -- exchange rate per currency
  insert into public.merch_exchange_rates (shelter_id, currency, thb_per_unit) values (a, 'ZZA', 1.5);
  insert into public.merch_exchange_rates (shelter_id, currency, thb_per_unit) values (b, 'ZZA', 2.5);
  begin
    insert into public.merch_exchange_rates (shelter_id, currency, thb_per_unit) values (a, 'ZZA', 3);
    raise exception 'rate: a duplicate currency within one shelter was accepted';
  exception when unique_violation then null;
  end;

  raise exception 'HARNESS-OK same diet type name, place name and currency held by two shelters; a duplicate within one refused';
end $$;
rollback;
