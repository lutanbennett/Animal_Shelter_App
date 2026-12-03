-- consumer: src/lib/shelter-names-default.ts
--
-- That file is namesFromRow / PRODUCT_NAMES (#cjlgn, PR #2001). A null row and an unregistered address read the same
-- there, so this migration only makes a visible difference once that code is live. Applied earlier it is harmless, not
-- wrong: the heading stays exactly as it is until the release ships.
--
-- #cjlgn. The platform front door is an EXPLICIT row with shelter_id null (0382's own header), and production's two
-- cooperjaidee.org rows are not: read live 2026-12-03 through the Management API, both point at `lanna`, so
-- cooperjaidee.org/login is headed with a customer's name and the product host is OWNED by a customer in the data.
--
-- HOW THEY CAME TO POINT AT LANNA, so nobody re-derives it: 0382 inserted both as null on purpose; 0390's blanket sweep
-- stamped Lanna over every null shelter_id, front-door rows included, and gave the column a current_shelter_id() default;
-- 0397 then set NOT NULL. 0448 (2026-11-27) dropped the NOT NULL and the default back off this one table but deliberately
-- did NOT re-null these two rows, because that stream could not read production. This is that recorded finding's other half.
--
-- WHY A MIGRATION AND NOT THE CONSOLE PRESS: product_admin_unmap_host (0414, re-cut by 0421) runs
-- `delete ... where host = v_host and shelter_id is not null` -- it DELETES the row rather than emptying it, and by its own
-- comment refuses to touch a null one. A deleted row leaves cooperjaidee.org a deployed host with no row at all, which is
-- exactly what scripts/check-deployed-hosts.mjs --env production exists to fail (#hostx) -- while the heading came out
-- right anyway, because namesFromRow() answers PRODUCT_NAMES for an unregistered address too. The page would look fixed
-- and the deploy check would go red. The state to reach is the one cooperjaidee-test.lannacare.org already has: the row
-- EXISTS, with no shelter.
--
-- SCOPE: these two hosts only, and only while they still point somewhere, so a second run is a no-op. A primary row may
-- not have a null shelter (shelter_hosts_primary_has_shelter, 0428) -- neither of these is primary on production, and the
-- guard below stops with a readable message rather than a constraint error if that is ever untrue. Lanna's own two
-- addresses are untouched, so nothing about shelter sign-in moves.
--
-- TO UNDO: update public.shelter_hosts set shelter_id = (select id from public.shelters where key = 'lanna')
--          where host in ('cooperjaidee.org', 'www.cooperjaidee.org');

do $$
declare
  v_primary text;
  v_n int;
begin
  select string_agg(host, ', ') into v_primary
    from public.shelter_hosts
   where host in ('cooperjaidee.org', 'www.cooperjaidee.org')
     and is_primary;

  if v_primary is not null then
    raise exception '0474: % is flagged primary, and a primary host may not have a null shelter (shelter_hosts_primary_has_shelter, 0428). Clear is_primary for it first, or re-point the shelter''s primary address.', v_primary
      using errcode = '23514';
  end if;

  update public.shelter_hosts
     set shelter_id = null
   where host in ('cooperjaidee.org', 'www.cooperjaidee.org')
     and shelter_id is not null;

  get diagnostics v_n = row_count;
  raise notice '0474: front-door rows emptied of their shelter: % (0 = already correct, re-run)', v_n;
end $$;
