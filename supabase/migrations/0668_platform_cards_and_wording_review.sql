-- consumer: none yet (#y1dqu t5, the filling script, and t6, the console queue)
--
-- #y1dqu t3 + t4, schema half. Shape, why, and the spec for t5/t6: docs/decisions/2026-12-30-platform-cards-and-wording-queue.md.
--
-- PLATFORM CARDS. A card held by a PERSON (auth.users.id), not by a role: the console has no roles. It is not a shelter card: it is not in
-- permission_activities, card_grants or cards.ts, so my_permissions() and can() never see it and no shelter Admin can give it. The database asks
-- has_platform_card(). public.product_admins (0411) is unchanged; a product administrator gives and takes these cards (with the second step).
--
-- PLATFORM WORDING. Rows belong to the platform, so no shelter_id. One row per (language, surface, place).
--   read:    a product administrator, or a holder of the translation card for that row's language.
--   approve / correct: only a holder of that language's card, with the second step, through the two functions below (no update policy exists).
--   fill:    the service role (t5's script).
--
-- Additive and re-runnable. To undo, in a new file: drop functions approve_platform_wording, correct_platform_wording,
-- holds_platform_translation, has_platform_card; drop tables platform_wording, platform_card_holders, platform_cards.

create table if not exists public.platform_cards (
  key       text primary key check (key ~ '^[a-z][a-z0-9_]{0,63}$'),
  kind      text not null check (kind in ('translation')),
  language  text not null check (language ~ '^[a-z]{2,3}$' and language <> 'en'),
  label     text not null,
  unique (kind, language)
);

insert into public.platform_cards (key, kind, language, label) values
  ('translate_th', 'translation', 'th', 'Platform translations: Thai'),
  ('translate_lo', 'translation', 'lo', 'Platform translations: Lao')
on conflict (key) do update set kind = excluded.kind, language = excluded.language, label = excluded.label;

create table if not exists public.platform_card_holders (
  user_id    uuid not null references auth.users(id) on delete cascade,
  card_key   text not null references public.platform_cards(key) on delete cascade,
  granted_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, card_key)
);

create table if not exists public.platform_wording (
  id          uuid primary key default gen_random_uuid(),
  language    text not null check (language ~ '^[a-z]{2,3}$' and language <> 'en'),
  surface     text not null check (surface in ('app', 'website')),
  place       text not null check (btrim(place) <> ''),                 -- where it appears: a dictionary key path, or page/key on the website
  english     text not null check (btrim(english) <> ''),
  proposed    text not null default '',                                 -- the translation as it arrived (never overwritten by a reviewer)
  translation text not null default '',                                 -- the translation as it stands
  status      text not null default 'waiting' check (status in ('waiting', 'approved', 'corrected')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (language, surface, place)
);
create index if not exists platform_wording_status_idx on public.platform_wording (language, status);

alter table public.platform_cards enable row level security;
alter table public.platform_card_holders enable row level security;
alter table public.platform_wording enable row level security;

revoke all on public.platform_cards, public.platform_card_holders, public.platform_wording from anon, authenticated;
grant select on public.platform_cards, public.platform_wording to authenticated;
grant select, insert, delete on public.platform_card_holders to authenticated;
grant select, insert, update, delete on public.platform_cards, public.platform_card_holders, public.platform_wording to service_role;

-- The one place "does the caller hold this platform card" is asked. Security definer so a policy can ask it.
create or replace function public.has_platform_card(p_card text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.platform_card_holders h where h.user_id = (select auth.uid()) and h.card_key = p_card);
$$;

create or replace function public.holds_platform_translation(p_language text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.platform_card_holders h join public.platform_cards c on c.key = h.card_key
     where h.user_id = (select auth.uid()) and c.kind = 'translation' and c.language = p_language);
$$;

drop policy if exists platform_cards_select on public.platform_cards;
create policy platform_cards_select on public.platform_cards for select to authenticated
  using ((select public.is_product_admin()) or public.has_platform_card(key));

drop policy if exists platform_card_holders_select on public.platform_card_holders;
create policy platform_card_holders_select on public.platform_card_holders for select to authenticated
  using ((select public.is_product_admin()) or user_id = (select auth.uid()));
drop policy if exists platform_card_holders_insert on public.platform_card_holders;
create policy platform_card_holders_insert on public.platform_card_holders for insert to authenticated
  with check ((select public.is_product_admin()));
drop policy if exists platform_card_holders_delete on public.platform_card_holders;
create policy platform_card_holders_delete on public.platform_card_holders for delete to authenticated
  using ((select public.is_product_admin()));
drop policy if exists platform_card_holders_insert_requires_aal2 on public.platform_card_holders;
create policy platform_card_holders_insert_requires_aal2 on public.platform_card_holders
  as restrictive for insert to authenticated
  with check ((select auth.jwt() ->> 'aal') = 'aal2');
drop policy if exists platform_card_holders_delete_requires_aal2 on public.platform_card_holders;
create policy platform_card_holders_delete_requires_aal2 on public.platform_card_holders
  as restrictive for delete to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2');

drop policy if exists platform_wording_select on public.platform_wording;
create policy platform_wording_select on public.platform_wording for select to authenticated
  using ((select public.is_product_admin()) or public.holds_platform_translation(language));

-- Approve the translation as it stands, one row or a group. All or nothing: one row in a language the caller has no card for refuses the lot.
-- Rows that are not waiting, or have no translation yet, are left alone; the count returned is the rows approved.
create or replace function public.approve_platform_wording(p_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare n integer;
begin
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if exists (select 1 from public.platform_wording w where w.id = any(p_ids) and not public.holds_platform_translation(w.language)) then
    raise exception 'translation card for that language required' using errcode = '42501';
  end if;
  update public.platform_wording
     set status = 'approved', reviewed_by = (select auth.uid()), reviewed_at = now(), updated_at = now()
   where id = any(p_ids) and status = 'waiting' and btrim(translation) <> '';
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Replace the translation. Every {blank} in the English must survive, as many times as it appears, and no new one may be invented.
create or replace function public.correct_platform_wording(p_id uuid, p_translation text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare w public.platform_wording%rowtype; wanted text[]; given text[];
begin
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  select * into w from public.platform_wording where id = p_id;
  if not found then return false; end if;
  if not public.holds_platform_translation(w.language) then
    raise exception 'translation card for that language required' using errcode = '42501';
  end if;
  if nullif(btrim(p_translation), '') is null then raise exception 'the translation text is required' using errcode = '22023'; end if;
  wanted := array(select m[1] from regexp_matches(w.english, '(\{[A-Za-z0-9_]+\})', 'g') as m order by 1);
  given := array(select m[1] from regexp_matches(p_translation, '(\{[A-Za-z0-9_]+\})', 'g') as m order by 1);
  if wanted is distinct from given then
    raise exception 'the translation must keep these blanks: %', array_to_string(wanted, ' ') using errcode = '22023';
  end if;
  update public.platform_wording
     set translation = btrim(p_translation), status = 'corrected', reviewed_by = (select auth.uid()), reviewed_at = now(), updated_at = now()
   where id = p_id;
  return true;
end;
$$;

revoke all on function public.has_platform_card(text), public.holds_platform_translation(text),
  public.approve_platform_wording(uuid[]), public.correct_platform_wording(uuid, text) from public, anon;
grant execute on function public.has_platform_card(text), public.holds_platform_translation(text),
  public.approve_platform_wording(uuid[]), public.correct_platform_wording(uuid, text) to authenticated, service_role;

-- The 0375 convention: definer functions are owned by rls_definer, and each RLS table lets it through.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'rls_definer') then
    drop policy if exists definer_all on public.platform_cards;
    create policy definer_all on public.platform_cards for all to rls_definer using (true) with check (true);
    drop policy if exists definer_all on public.platform_card_holders;
    create policy definer_all on public.platform_card_holders for all to rls_definer using (true) with check (true);
    drop policy if exists definer_all on public.platform_wording;
    create policy definer_all on public.platform_wording for all to rls_definer using (true) with check (true);
    grant select on public.platform_cards, public.platform_card_holders, public.platform_wording to rls_definer;
    grant update on public.platform_wording to rls_definer;
    alter function public.has_platform_card(text) owner to rls_definer;
    alter function public.holds_platform_translation(text) owner to rls_definer;
    alter function public.approve_platform_wording(uuid[]) owner to rls_definer;
    alter function public.correct_platform_wording(uuid, text) owner to rls_definer;
  end if;
end $$;

notify pgrst, 'reload schema';
