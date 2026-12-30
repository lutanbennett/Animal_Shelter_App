-- Rollback harness for 0668_platform_cards_and_wording_review.sql. Dev only. Success is the HARNESS-OK message, raised on purpose so nothing commits.
--   node scripts/run-harness.mjs supabase/harness/0668_platform_cards_harness.sql
-- Sets request.jwt.claims with a role, so is_trusted_caller() is false and the per-shelter policies apply.
begin;

create function pg_temp.try_as(u uuid, aal text, stmt text) returns bigint language plpgsql as $f$
declare n bigint;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', aal)::text, true);
  set local role authenticated;
  begin
    execute stmt into n;
  exception when others then
    n := -1;
  end;
  reset role;
  return n;
end $f$;

do $h$
declare
  u_th uuid := gen_random_uuid();    -- holds translate_th ONLY
  u_none uuid := gen_random_uuid();  -- holds nothing
  w_th uuid; w_blank uuid; w_lo uuid;
  t record; n bigint; shelter text; seen bigint := 0; checked int := 0;
begin
  insert into auth.users (id, email) values (u_th, 'h-th@example.invalid'), (u_none, 'h-none@example.invalid');
  insert into platform_card_holders (user_id, card_key) values (u_th, 'translate_th');
  insert into platform_wording (language, surface, place, english, translation) values ('th', 'app', 'h.one', 'Hello', 'x') returning id into w_th;
  insert into platform_wording (language, surface, place, english, translation) values ('th', 'app', 'h.blank', '{a} dogs', '{a}') returning id into w_blank;
  insert into platform_wording (language, surface, place, english, translation) values ('lo', 'app', 'h.one', 'Hello', 'x') returning id into w_lo;

  -- the Thai card: Thai rows only, no Lao
  if pg_temp.try_as(u_th, 'aal1', $q$select count(*) from platform_wording where language = 'th' and place like 'h.%'$q$) <> 2 then raise exception 'FAIL 1: Thai holder does not read the Thai rows'; end if;
  if pg_temp.try_as(u_th, 'aal1', $q$select count(*) from platform_wording where language <> 'th'$q$) <> 0 then raise exception 'FAIL 2: Thai holder reads another language'; end if;
  if pg_temp.try_as(u_th, 'aal1', $q$select count(*) from platform_cards$q$) <> 1 then raise exception 'FAIL 3: Thai holder sees other cards'; end if;

  -- no card: nothing
  if pg_temp.try_as(u_none, 'aal2', $q$select (select count(*) from platform_wording) + (select count(*) from platform_cards) + (select count(*) from platform_card_holders)$q$) <> 0 then raise exception 'FAIL 4: a login with no card reads platform rows'; end if;

  -- neither login reads any shelter's rows: every public table with shelter_id, under each shelter's header
  for shelter in select id::text from shelters loop
    perform set_config('request.headers', json_build_object('x-shelter-id', shelter)::text, true);
    for t in select c.relname from pg_class c join pg_namespace ns on ns.oid = c.relnamespace
              join pg_attribute a on a.attrelid = c.oid and a.attname = 'shelter_id' and not a.attisdropped
             where ns.nspname = 'public' and c.relkind in ('r', 'p') and has_table_privilege('authenticated', c.oid, 'select')
               -- saved_dashboard_views: shelter-wide views answer any signed-in login, role or not (0618). Not this migration's; reported in the PR.
               and c.relname <> 'saved_dashboard_views' loop
      -- platform_content translations carry a null shelter and are readable by any signed-in login (0476): not a shelter's record.
      n := pg_temp.try_as(u_th, 'aal2', format('select count(*) from public.%I where shelter_id is not null', t.relname));
      if n > 0 then raise exception 'FAIL 5: Thai holder reads % rows of % (shelter %)', n, t.relname, shelter; end if;
      checked := checked + 1;
    end loop;
  end loop;
  perform set_config('request.headers', '', true);
  if checked = 0 then raise exception 'FAIL 5b: no shelter table was checked'; end if;

  -- writes: second step, own language, blanks kept, holders not self-granted
  if pg_temp.try_as(u_th, 'aal1', format('select approve_platform_wording(array[%L]::uuid[])', w_th)) <> -1 then raise exception 'FAIL 6: approved without the second step'; end if;
  if pg_temp.try_as(u_th, 'aal2', format('select approve_platform_wording(array[%L, %L]::uuid[])', w_th, w_lo)) <> -1 then raise exception 'FAIL 7: approved a group holding another language'; end if;
  if pg_temp.try_as(u_none, 'aal2', format('select approve_platform_wording(array[%L]::uuid[])', w_th)) <> -1 then raise exception 'FAIL 8: a login with no card approved'; end if;
  if pg_temp.try_as(u_th, 'aal2', format('select approve_platform_wording(array[%L]::uuid[])', w_th)) <> 1 then raise exception 'FAIL 9: Thai holder could not approve'; end if;
  if pg_temp.try_as(u_th, 'aal2', format('select correct_platform_wording(%L, %L)::int', w_blank, 'no blank')) <> -1 then raise exception 'FAIL 10: a dropped blank was accepted'; end if;
  if pg_temp.try_as(u_th, 'aal2', format('select correct_platform_wording(%L, %L)::int', w_blank, 'y {a}')) <> 1 then raise exception 'FAIL 11: correction refused'; end if;
  if (select status from platform_wording where id = w_blank) <> 'corrected' or (select status from platform_wording where id = w_th) <> 'approved'
     or (select status from platform_wording where id = w_lo) <> 'waiting' then raise exception 'FAIL 12: statuses wrong'; end if;
  if pg_temp.try_as(u_th, 'aal2', format($q$with x as (update platform_wording set translation = 'z' where id = %L returning 1) select count(*) from x$q$, w_th)) > 0 then raise exception 'FAIL 13: a direct update got through'; end if;
  if pg_temp.try_as(u_th, 'aal2', format($q$with x as (insert into platform_card_holders (user_id, card_key) values (%L, 'translate_lo') returning 1) select count(*) from x$q$, u_th)) <> -1 then raise exception 'FAIL 14: a holder gave themself a card'; end if;

  -- 0669: only a product administrator with the second step gives or lists cards
  if pg_temp.try_as(u_th, 'aal2', $q$select product_admin_give_platform_card('h-none@example.invalid', 'translate_th')::int$q$) <> -1 then raise exception 'FAIL 15: a card holder gave a card'; end if;
  if pg_temp.try_as(u_th, 'aal2', $q$select count(*) from product_admin_platform_card_holders()$q$) <> 0 then raise exception 'FAIL 16: a card holder listed the holders'; end if;
  insert into product_admins (user_id) values (u_none);
  if pg_temp.try_as(u_none, 'aal1', $q$select product_admin_give_platform_card('h-none@example.invalid', 'translate_lo')::int$q$) <> -1 then raise exception 'FAIL 17: gave a card without the second step'; end if;
  if pg_temp.try_as(u_none, 'aal2', $q$select product_admin_give_platform_card('H-NONE@example.invalid', 'translate_lo')::int$q$) <> 1 then raise exception 'FAIL 18: an administrator could not give a card'; end if;
  if pg_temp.try_as(u_none, 'aal2', $q$select count(*) from product_admin_platform_card_holders() where email like 'h-%'$q$) <> 2 then raise exception 'FAIL 19: holder list wrong'; end if;
  if pg_temp.try_as(u_none, 'aal2', format($q$with x as (delete from platform_card_holders where user_id = %L returning 1) select count(*) from x$q$, u_th)) <> 1 then raise exception 'FAIL 20: an administrator could not take a card away'; end if;

  raise exception 'HARNESS-OK: platform cards and wording queue behave (% shelter-table reads checked, all empty)', checked;
end $h$;

rollback;
