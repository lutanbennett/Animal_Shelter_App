-- Harness for 0513: begin ... rollback, ends by raising its result. Run: node scripts/run-harness.mjs supabase/harness/0513_shelter_number.sql
-- Proves the data shape only; no request.jwt.claims are sent, so it says nothing about who may call the resolver (service_role only by grant).
begin;
do $$
declare n int; lanna int; fresh int; dupes int; r uuid;
begin
  select count(*) into n from shelters where number is null;
  if n <> 0 then raise exception 'FAIL: % shelters have no number', n; end if;
  select count(*) - count(distinct number) into dupes from shelters;
  if dupes <> 0 then raise exception 'FAIL: duplicate numbers'; end if;
  select number into lanna from shelters where key = 'lanna';
  if lanna is distinct from 1 then raise exception 'FAIL: lanna is %, expected 1', lanna; end if;

  insert into shelters (key, name) values ('zz-harness-a', 'Zz harness') returning number into fresh;
  if fresh <= lanna then raise exception 'FAIL: new shelter got %', fresh; end if;
  if resolve_shelter_by_number(fresh) is null then raise exception 'FAIL: resolver missed the new shelter'; end if;

  begin
    update shelters set number = number + 1000 where key = 'zz-harness-a';
    raise exception 'FAIL: number changed';
  exception when others then
    if sqlerrm not like '%cannot change%' then raise; end if;
  end;

  update shelters set archived_at = now() where key = 'zz-harness-a';
  if resolve_shelter_by_number(fresh) is not null then raise exception 'FAIL: archived shelter resolved'; end if;
  if resolve_shelter_by_number(999999) is not null then raise exception 'FAIL: unknown number resolved'; end if;

  raise exception 'PASS 0513: all shelters numbered, lanna=1, new=% , number fixed, archived and unknown resolve to nothing', fresh;
end $$;
rollback;
