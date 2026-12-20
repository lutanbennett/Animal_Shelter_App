#!/usr/bin/env node
/**
 * Proves 0583 (#invex t1), keeping nothing: one begin ... rollback. node scripts/prove-invoice-in-expenses.mjs  (dev project)
 * The number comes back for a dated and a month-only bill, exactly as stored; a login with no card is refused; another shelter reads none;
 * it prints the totals, which on dev's data (2026-12-20) were the same before 0583: 51 rows / 48307.61 and 1 row / 333.00.
 */
import { exitWith } from "./lib/exit.mjs";
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
const { name: envName } = parseEnvArg(process.argv.slice(2));
const env = loadEnv(envName);
const ref = projectRef(env);
const harness = String.raw`begin;
do $$
declare v_shelter uuid; v_uid uuid := gen_random_uuid(); v_uid2 uuid := gen_random_uuid(); v_role uuid; v_t timestamptz; v_ms numeric; v_n int; v_s numeric; v_n2 int; v_s2 numeric; v_inv int; v_bill uuid; v_msg text := '';
begin
  select shelter_id into v_shelter from bills where voided_at is null and bill_date is not null limit 1;
  insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'harness-0583@example.invalid', '{}'::jsonb, '{}'::jsonb, now(), now());
  insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (v_uid2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'harness-0583b@example.invalid', '{}'::jsonb, '{}'::jsonb, now(), now());
  insert into roles (key, name, kind, shelter_id) values ('h0583_expenses', 'h expenses', 'custom', v_shelter) returning id into v_role;
  insert into role_cards (role_id, card, shelter_id) values (v_role, 'view_expenses', v_shelter);
  insert into user_roles (user_id, role_id, shelter_id) values (v_uid, v_role, v_shelter);
  -- v_uid2 holds no card at all.
  select b.id into v_bill from bills b join bill_lines l on l.bill_id=b.id where b.voided_at is null and b.bill_date is not null and l.amount is not null and l.kind_id is not null limit 1;
  update bills set invoice_number = '00123' where id = v_bill;
  update bills set invoice_number = '000789' where voided_at is null and bill_date is null and date_precision = 'month';

  perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', v_shelter)::text, true);
  execute 'set local role authenticated';
  v_t := clock_timestamp();
  select count(*), coalesce(sum(amount),0) into v_n, v_s from expense_report('2000-01-01','2100-12-31');
  v_ms := extract(epoch from clock_timestamp()-v_t)*1000;
  select count(*), coalesce(sum(total),0) into v_n2, v_s2 from expense_month_only('2000-01-01','2100-12-31');
  v_msg := format('report rows=%s sum=%s ms=%s; month rows=%s sum=%s', v_n, v_s, round(v_ms,1), v_n2, v_s2);
  select count(*) into v_inv from expense_report('2000-01-01','2100-12-31') where bill_id = v_bill and invoice_number = '00123';
  if v_inv < 1 then raise exception 'FAIL dated bill number'; end if;
  select count(*) into v_inv from expense_report('2000-01-01','2100-12-31') r join bills b on b.id = r.bill_id where r.invoice_number is distinct from b.invoice_number;
  if v_inv > 0 then raise exception 'FAIL number differs from the bill'; end if;
  select count(*) into v_inv from expense_month_only('2000-01-01','2100-12-31') where invoice_number = '000789';
  if v_inv < 1 then raise exception 'FAIL month-only number'; end if;
  -- no card: refused
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid2, 'role', 'authenticated')::text, true);
  begin perform * from expense_report('2000-01-01','2100-12-31'); raise exception 'FAIL no card allowed';
  exception when insufficient_privilege then null; end;
  begin perform * from expense_month_only('2000-01-01','2100-12-31'); raise exception 'FAIL no card allowed (month)';
  exception when insufficient_privilege then null; end;
  -- another shelter: card holder with a different shelter header sees none of these bills
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', gen_random_uuid())::text, true);
  begin
    select count(*) into v_inv from expense_report('2000-01-01','2100-12-31');
    if v_inv > 0 then raise exception 'FAIL other shelter rows %', v_inv; end if;
  exception when insufficient_privilege then null; end;
  v_msg := v_msg || '; PROVEN';

  raise exception 'RESULT %', v_msg;
end $$;
rollback;
`;
const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query: harness }),
});
const text = await res.text();
const ok = text.includes("PROVEN");
console.log(ok ? "invoice-in-expenses: all claims proven (rolled back). " + (text.match(/RESULT[^\\]*/) ?? [""])[0] : "NOT PROVEN: " + text.slice(0, 600));
await exitWith(ok ? 0 : 1);
