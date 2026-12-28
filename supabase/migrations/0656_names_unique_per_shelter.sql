-- #unqsh t1: three rules that were unique across EVERY shelter become unique per shelter: the diet type name,
-- the live community place name, and the exchange-rate key (one rate per currency per shelter).
--
-- No existing row can break the new rules: each old rule is stricter than the new one, and shelter_id is NOT NULL on
-- all three tables. Nothing references merch_exchange_rates, so its primary key can be replaced. Re-runnable.

alter table public.diet_types drop constraint if exists diet_types_name_key;
drop index if exists public.diet_types_shelter_name_key;
create unique index diet_types_shelter_name_key on public.diet_types (shelter_id, name);

drop index if exists public.community_places_live_name_unique;
create unique index community_places_live_name_unique
  on public.community_places (shelter_id, lower(btrim(name))) where (archived_at is null);

alter table public.merch_exchange_rates drop constraint if exists merch_exchange_rates_pkey;
alter table public.merch_exchange_rates
  add constraint merch_exchange_rates_pkey primary key (shelter_id, currency);
