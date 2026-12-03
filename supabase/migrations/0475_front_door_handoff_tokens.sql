-- consumer: src/app/platform/handoff/route.ts, src/app/auth/handoff/route.ts, src/lib/auth/handoff.ts
-- (None of them exist yet: they are the app half of #sgnwf step 4, the next batch. Applied earlier this is harmless: nothing reads it.)
--
-- #sgnwf step 4, SCHEMA HALF: the one-time handoff token that lets a person click from the chooser on the product host straight into a
-- shelter on its own host with no second sign-in, while auth cookies stay host-only. Specification for the app half, every column and the
-- order of checks: docs/decisions/2026-12-03-front-door-handoff-schema.md.
--
-- WHAT IS STORED: a SHA-256 of the token, never the token. A leaked read of this table yields nothing that can be presented.
-- SINGLE USE IS ENFORCED HERE, NOT IN THE ROUTE: handoff_redeem() burns the row with one `update ... where used_at is null and expires_at > now()
-- returning`, so two exchanges racing for the same token cannot both win; the row lock decides. The record of use survives (the row is kept,
-- with used_at and outcome).
-- WHO CAN TOUCH IT: service_role only (the 0404 / 0382 pattern). anon and authenticated hold no grant and there is no policy, so no login of
-- any card or role can read, mint or redeem. The functions are security INVOKER, so they need no card gate and widen nothing: they cannot
-- do more than service_role already can. The mint function takes the login as an argument, so the app half MUST pass the user id of a
-- session it has just verified on the product host, never a value from the request.
-- THE EXCHANGE IS NOT A SECOND WAY IN: a token can only be minted for a login that holds a role at that shelter right now, and redeem checks
-- again, so the table cannot name a login or shelter the person was not already entitled to.
-- Re-runnable. TO UNDO: drop function handoff_mint(uuid, uuid, text, int), handoff_redeem(text, text), handoff_purge(); drop table front_door_handoffs.

create table if not exists public.front_door_handoffs (
  id          uuid primary key default gen_random_uuid(),
  token_hash  text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  user_id     uuid not null references auth.users(id) on delete cascade,
  shelter_id  uuid not null references public.shelters(id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  used_at     timestamptz,
  outcome     text check (outcome in ('ok', 'wrong_shelter', 'role_gone')),
  constraint front_door_handoffs_short_lived check (expires_at > created_at and expires_at <= created_at + interval '2 minutes'),
  constraint front_door_handoffs_used_has_outcome check ((used_at is null) = (outcome is null))
);

create index if not exists front_door_handoffs_expires_idx on public.front_door_handoffs (expires_at);

alter table public.front_door_handoffs enable row level security;
revoke all on public.front_door_handoffs from public, anon, authenticated;
grant select, insert, update, delete on public.front_door_handoffs to service_role;

-- Mint. Returns the expiry. Raises 'no_role' (login holds no role at that shelter), 'shelter_closed', 'bad_ttl' or 'bad_hash'.
create or replace function public.handoff_mint(p_user_id uuid, p_shelter_id uuid, p_token_hash text, p_ttl_seconds int default 30)
returns timestamptz
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare v_exp timestamptz;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then raise exception 'bad_hash'; end if;
  if p_ttl_seconds is null or p_ttl_seconds < 5 or p_ttl_seconds > 120 then raise exception 'bad_ttl'; end if;
  if not exists (select 1 from public.shelters s where s.id = p_shelter_id and s.archived_at is null) then raise exception 'shelter_closed'; end if;
  if not exists (select 1 from public.user_roles ur where ur.user_id = p_user_id and ur.shelter_id = p_shelter_id) then raise exception 'no_role'; end if;
  v_exp := now() + make_interval(secs => p_ttl_seconds);
  insert into public.front_door_handoffs (token_hash, user_id, shelter_id, expires_at) values (p_token_hash, p_user_id, p_shelter_id, v_exp);
  return v_exp;
end;
$$;

-- Redeem. p_host is the request host the shelter's own site saw. ALWAYS returns exactly one row: outcome is one of
--   'ok' | 'unknown' | 'expired' | 'used' | 'wrong_shelter' | 'role_gone'; user_id and shelter_id are filled ONLY on 'ok'.
-- An unused, unexpired token is burned by the first attempt whatever its outcome (a token shown at the wrong host is spent, not kept).
create or replace function public.handoff_redeem(p_token_hash text, p_host text)
returns table (outcome text, user_id uuid, shelter_id uuid)
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare r public.front_door_handoffs; v_out text;
begin
  update public.front_door_handoffs h set used_at = now(), outcome = 'ok'
   where h.token_hash = p_token_hash and h.used_at is null and h.expires_at > now()
   returning h.* into r;
  if r.id is null then
    select h.* into r from public.front_door_handoffs h where h.token_hash = p_token_hash;
    if r.id is null then return query select 'unknown'::text, null::uuid, null::uuid; return; end if;
    return query select (case when r.used_at is not null then 'used' else 'expired' end)::text, null::uuid, null::uuid;
    return;
  end if;
  if public.resolve_shelter_host(p_host) is distinct from r.shelter_id then
    v_out := 'wrong_shelter';
  elsif not exists (select 1 from public.user_roles ur where ur.user_id = r.user_id and ur.shelter_id = r.shelter_id)
     or not exists (select 1 from public.shelters s where s.id = r.shelter_id and s.archived_at is null) then
    v_out := 'role_gone';
  end if;
  if v_out is not null then
    update public.front_door_handoffs h set outcome = v_out where h.id = r.id;
    return query select v_out, null::uuid, null::uuid;
    return;
  end if;
  return query select 'ok'::text, r.user_id, r.shelter_id;
end;
$$;

-- Housekeeping: rows older than a day are of no further use. Returns how many it removed. Nothing schedules it yet (app half or Worker).
create or replace function public.handoff_purge() returns int
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare n int;
begin
  delete from public.front_door_handoffs where expires_at < now() - interval '1 day';
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.handoff_mint(uuid, uuid, text, int), public.handoff_redeem(text, text), public.handoff_purge() from public, anon, authenticated;
grant execute on function public.handoff_mint(uuid, uuid, text, int), public.handoff_redeem(text, text), public.handoff_purge() to service_role;
