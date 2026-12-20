#!/usr/bin/env node
/**
 * Proves 0584 (#dnfil), keeping nothing: one begin ... rollback. node scripts/prove-donations-in-files.mjs  (dev project)
 * By card: browse_files alone sees no receipt; donations_receipts alone gets no Files page; both see them (filed only, number not donor,
 * voided ones marked); a login on another shelter header sees none. Receipt rows are inserted under made-up number series, then rolled back.
 */
import { exitWith } from "./lib/exit.mjs";
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
const { name: envName } = parseEnvArg(process.argv.slice(2));
const env = loadEnv(envName);
const ref = projectRef(env);
const harness = String.raw`begin;
do $$
declare v_shelter uuid; v_don uuid; v_uA uuid := gen_random_uuid(); v_uB uuid := gen_random_uuid(); v_uC uuid := gen_random_uuid();
  v_rA uuid; v_rB uuid; v_rC uuid; v_n int; v_total int; v_msg text := ''; v_t timestamptz; v_ms numeric; v_leak int;
begin
  select shelter_id, donation_id into v_shelter, v_don from donation_receipts where drive_file_id is not null limit 1;
  select count(*) into v_total from donation_receipts where shelter_id = v_shelter and drive_file_id is not null;
  insert into donation_receipts (number, donation_id, country, issued_on, content, issuer, drive_file_id, voided_at, void_reason, shelter_id)
  values ('ZZ9000001', v_don, 'TH', date '2025-03-04', '{"donor":"Test Donor Name"}'::jsonb, '{}'::jsonb, 'harness-file-1', now(), 'harness', v_shelter),
         ('ZZ9000002', v_don, 'TH', date '2025-03-05', '{}'::jsonb, '{}'::jsonb, null, now(), 'harness', v_shelter);
  insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'harness-0584-' || u || '@example.invalid', '{}'::jsonb, '{}'::jsonb, now(), now() from unnest(array[v_uA, v_uB, v_uC]) u;
  insert into roles (key, name, kind, shelter_id) values ('h0584_a', 'h a', 'custom', v_shelter) returning id into v_rA;
  insert into roles (key, name, kind, shelter_id) values ('h0584_b', 'h b', 'custom', v_shelter) returning id into v_rB;
  insert into roles (key, name, kind, shelter_id) values ('h0584_c', 'h c', 'custom', v_shelter) returning id into v_rC;
  insert into role_cards (role_id, card, shelter_id) values (v_rA, 'browse_files', v_shelter), (v_rB, 'donations_receipts', v_shelter), (v_rC, 'browse_files', v_shelter), (v_rC, 'donations_receipts', v_shelter);
  insert into user_roles (user_id, role_id, shelter_id) values (v_uA, v_rA, v_shelter), (v_uB, v_rB, v_shelter), (v_uC, v_rC, v_shelter);
  perform set_config('request.headers', json_build_object('x-shelter-id', v_shelter)::text, true);
  execute 'set local role authenticated';

  -- files.browse alone: Files opens, no receipt
  perform set_config('request.jwt.claims', json_build_object('sub', v_uA, 'role', 'authenticated')::text, true);
  select count(*) into v_n from file_index where area = 'donations';
  if v_n <> 0 then raise exception 'FAIL browse alone sees % receipts', v_n; end if;
  -- receipts card alone: no Files page at all
  perform set_config('request.jwt.claims', json_build_object('sub', v_uB, 'role', 'authenticated')::text, true);
  select count(*) into v_n from file_index;
  if v_n <> 0 then raise exception 'FAIL receipts card alone reads file_index: %', v_n; end if;
  -- both: filed receipts only, number as name, voided marked, no donor
  perform set_config('request.jwt.claims', json_build_object('sub', v_uC, 'role', 'authenticated')::text, true);
  v_t := clock_timestamp();
  select count(*) into v_n from file_index where area = 'donations';
  v_ms := extract(epoch from clock_timestamp()-v_t)*1000;
  if v_n <> v_total + 1 then raise exception 'FAIL both cards: % rows, expected %', v_n, v_total + 1; end if;
  if exists (select 1 from file_index where area = 'donations' and (parent_area <> 'finances' or year is null or group_name is not null or file_name !~ '^[A-Z]+[0-9]{7}\.pdf$')) then raise exception 'FAIL shape'; end if;
  if not exists (select 1 from file_index where owner_type = 'donation_receipt_void' and file_name = 'ZZ9000001.pdf' and year = '2025') then raise exception 'FAIL void row'; end if;
  if exists (select 1 from file_index where file_name = 'ZZ9000002.pdf') then raise exception 'FAIL unfiled listed'; end if;
  if exists (select 1 from file_index where to_jsonb(file_index)::text ilike '%Test Donor Name%') then raise exception 'FAIL donor in row'; end if;
  if not exists (select 1 from file_index_areas where parent_area = 'finances' and area = 'donations') then raise exception 'FAIL areas'; end if;
  -- another shelter: both cards, wrong header
  perform set_config('request.headers', json_build_object('x-shelter-id', gen_random_uuid())::text, true);
  select count(*) into v_leak from file_index where area = 'donations';
  if v_leak > 0 then raise exception 'FAIL other shelter sees %', v_leak; end if;
  v_msg := format('both cards see %s receipts (%s filed + 1 void), query %s ms', v_n, v_total, round(v_ms,1));
  raise exception 'RESULT % PROVEN', v_msg;
end $$;
rollback;
`;
const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query: harness }),
});
const text = await res.text();
const ok = text.includes("PROVEN");
console.log(ok ? "donations-in-files: all claims proven (rolled back). " + (text.match(/RESULT[^"]*/) ?? [""])[0] : "NOT PROVEN: " + text.slice(0, 700));
await exitWith(ok ? 0 : 1);
