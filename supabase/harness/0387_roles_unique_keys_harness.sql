-- Proves 0387 against real rows. Run: node scripts/run-harness.mjs supabase/harness/0387_roles_unique_keys_harness.sql
-- Ends by raising; success is the message 'HARNESS OK'. Keeps nothing.
begin;
do $$
declare a uuid; b uuid; ok boolean;
begin
  insert into shelters(key,name) values ('h-a','A') returning id into a;
  insert into shelters(key,name) values ('h-b','B') returning id into b;

  -- Restated 2026-12-23 (#wrtst t6): roles.shelter_id is NOT NULL now, which is stronger than the null-shelter uniqueness 0387 first proved,
  -- so a role with no shelter is refused outright (the unique indexes still decide the per-shelter cases below).
  ok := false;
  begin insert into roles(key,name,kind,is_admin) values ('h_admin1','x','custom',true);
  exception when not_null_violation then ok := true; end;
  if not ok then raise exception 'a role with no shelter was allowed'; end if;

  -- two Admins in two shelters allowed; same shelter refused
  insert into roles(key,name,kind,is_admin,shelter_id) values ('admin','Admin','fixed',true,a);
  insert into roles(key,name,kind,is_admin,shelter_id) values ('admin','Admin','fixed',true,b);
  ok := false;
  begin insert into roles(key,name,kind,is_admin,shelter_id) values ('h_admin3','x','custom',true,a);
  exception when unique_violation then ok := true; end;
  if not ok then raise exception 'second Admin in one shelter was allowed'; end if;

  -- volunteer in two shelters allowed; twice in one refused
  insert into roles(key,name,kind,shelter_id) values ('volunteer','V','custom',a);
  insert into roles(key,name,kind,shelter_id) values ('volunteer','V','custom',b);
  ok := false;
  begin insert into roles(key,name,kind,shelter_id) values ('volunteer','V','custom',a);
  exception when unique_violation then ok := true; end;
  if not ok then raise exception 'duplicate key in one shelter was allowed'; end if;

  raise exception 'HARNESS OK';
end $$;
rollback;
