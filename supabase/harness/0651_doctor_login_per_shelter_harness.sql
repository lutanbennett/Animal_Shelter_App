-- Proves the 0651 index rules and nothing else. It runs with no JWT claims, so every per-shelter policy stands
-- aside: it proves NOTHING about what anon or a signed-in login can see.
begin;
do $$
declare
  a uuid; b uuid; u uuid; n int;
begin
  select id into a from public.shelters order by created_at limit 1;
  select id into b from public.shelters where id <> a order by created_at limit 1;
  select id into u from auth.users x where not exists (select 1 from public.doctors d where d.user_id = x.id) limit 1;
  if a is null or b is null or u is null then raise exception 'fixtures missing (two shelters, one unlinked login)'; end if;

  insert into public.doctors (shelter_id, name, user_id) values (a, 'zz-0651 one', u);
  insert into public.doctors (shelter_id, name, user_id) values (b, 'zz-0651 one', u);
  select count(*) into n from public.doctors where user_id = u;
  if n <> 2 then raise exception 'two shelters: expected 2 rows, got %', n; end if;

  begin
    insert into public.doctors (shelter_id, name, user_id) values (a, 'zz-0651 two', u);
    raise exception 'same shelter: a second doctor for one login was accepted';
  exception when unique_violation then null;
  end;

  -- The update path too (linkDoctor writes user_id onto an existing row).
  insert into public.doctors (shelter_id, name) values (b, 'zz-0651 three');
  begin
    update public.doctors set user_id = u where shelter_id = b and name = 'zz-0651 three';
    raise exception 'same shelter: linking a second doctor by update was accepted';
  exception when unique_violation then null;
  end;

  raise exception 'HARNESS-OK one login at two shelters allowed; a second doctor in one shelter refused on insert and update';
end $$;
rollback;
