-- #hredr, against real rows, keeping nothing. Run on dev after 0502. Sends no anon claims, so it proves nothing about anon or shelter
-- scoping; it proves the minting, the held-host refusal and the printed-tag promise. Success is the final 'HARNESS PASSED' error.
begin;
do $$
declare a uuid; b uuid; d text := public.platform_shelter_domain(); got uuid; refused text;
begin
  if d is null then raise exception 'no platform domain on this database'; end if;
  insert into public.shelters (key, name) values ('h0501-a', 'Harness A') returning id into a;
  insert into public.shelters (key, name) values ('h0501-b', 'Harness B') returning id into b;
  insert into public.shelter_hosts (host, shelter_id) values ('h0501-a.' || d, a);
  insert into public.shelter_hosts (host, shelter_id) values ('old.h0501.invalid', a);
  if (select host from public.shelter_hosts where shelter_id = a and is_primary) <> 'old.h0501.invalid' then
    raise exception 'own address did not take the primary mark';
  end if;

  -- The shelter changes its public domain: the old one is removed, a new one added.
  delete from public.shelter_hosts where host = 'old.h0501.invalid';
  insert into public.shelter_hosts (host, shelter_id) values ('new.h0501.invalid', a);
  got := public.resolve_shelter_host('h0501-a.' || d);
  if got is distinct from a then raise exception 'the tag host no longer reaches the shelter'; end if;

  -- Nobody else may take the retired one.
  begin
    insert into public.shelter_hosts (host, shelter_id) values ('old.h0501.invalid', b);
    raise exception 'a held host was given away';
  exception when sqlstate 'SH001' then get stacked diagnostics refused = message_text;
  end;
  if refused <> 'Harness A' then raise exception 'refusal names %', refused; end if;
  -- ...and its own shelter may take it back.
  insert into public.shelter_hosts (host, shelter_id) values ('old.h0501.invalid', a);

  -- Trial sandpit to trial sandpit is the one transfer.
  update public.shelters set is_trial = true where id in (a, b);
  delete from public.shelter_hosts where host = 'old.h0501.invalid';
  insert into public.shelter_hosts (host, shelter_id) values ('old.h0501.invalid', b);

  raise exception 'HARNESS PASSED';
end $$;
rollback;
