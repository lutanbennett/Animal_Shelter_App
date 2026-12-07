-- #hredr: the console's own functions, as a product administrator at aal2 (claims set, role claim authenticated). Keeps nothing.
-- Needs one row in product_admins. Success is the final 'HARNESS PASSED' error.
begin;
do $$
declare who uuid; a uuid; b uuid; t uuid; d text := public.platform_shelter_domain();
begin
  select user_id into who from public.product_admins limit 1;
  if who is null then raise exception 'no product administrator on this database'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', who, 'aal', 'aal2', 'role', 'authenticated')::text, true);

  a := public.product_admin_create_shelter('h0501-c', 'Harness C');
  if public.resolve_shelter_host('h0501-c.' || d) is distinct from a then raise exception 'born without its address'; end if;
  perform public.product_admin_map_host(a, 'h0501-c.' || d); -- already its own: a no-op
  perform public.product_admin_map_host(a, 'c.h0501.invalid');
  begin
    perform public.product_admin_unmap_host('h0501-c.' || d);
    raise exception 'a live shelter lost its platform address';
  exception when sqlstate 'SH002' then null;
  end;
  perform public.product_admin_unmap_host('c.h0501.invalid');
  b := public.product_admin_create_shelter('h0501-d', 'Harness D');
  begin
    perform public.product_admin_map_host(b, 'c.h0501.invalid');
    raise exception 'a held host was given away';
  exception when sqlstate 'SH001' then null;
  end;

  -- The trial presses still work now that a sandpit is born with an address.
  t := public.trial_make_sandpit();
  perform public.product_admin_retire_trial(t);

  raise exception 'HARNESS PASSED';
end $$;
rollback;
