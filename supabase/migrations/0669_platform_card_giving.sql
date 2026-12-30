-- consumer: none yet (#y1dqu t6, the console screen)
--
-- #y1dqu t3: giving a platform card (0668) to a person by email, and listing who holds one. Both need auth.users, which no login may
-- read, so they are security definer and STAY OWNED BY postgres (a re-owned role is refused auth.users; 0425's precedent). Product
-- administrators only; giving also needs the second step. Taking a card away needs no function: 0668's delete policy does it.
-- Re-runnable. To undo, in a new file: drop both functions.

create or replace function public.product_admin_platform_card_holders()
returns table (user_id uuid, email text, card_key text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select h.user_id, u.email::text, h.card_key, h.created_at
    from public.platform_card_holders h join auth.users u on u.id = h.user_id
   where public.is_product_admin()
   order by u.email, h.card_key;
$$;

-- False when no login has that email yet; true when the person holds the card afterwards.
create or replace function public.product_admin_give_platform_card(p_email text, p_card text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_user uuid;
begin
  if not public.is_product_admin() then raise exception 'product admin only' using errcode = '42501'; end if;
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'second step (aal2) required' using errcode = '42501'; end if;
  if not exists (select 1 from public.platform_cards where key = p_card) then raise exception 'no such platform card' using errcode = '22023'; end if;
  select id into v_user from auth.users where lower(email) = lower(btrim(p_email)) limit 1;
  if v_user is null then return false; end if;
  insert into public.platform_card_holders (user_id, card_key, granted_by) values (v_user, p_card, (select auth.uid()))
  on conflict (user_id, card_key) do nothing;
  return true;
end;
$$;

revoke all on function public.product_admin_platform_card_holders(), public.product_admin_give_platform_card(text, text) from public, anon;
grant execute on function public.product_admin_platform_card_holders(), public.product_admin_give_platform_card(text, text) to authenticated, service_role;

notify pgrst, 'reload schema';
