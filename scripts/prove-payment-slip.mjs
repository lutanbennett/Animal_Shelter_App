#!/usr/bin/env node
/**
 * Proves 0542 (#bphfl t5), keeping nothing: one `begin ... rollback`, each claim a `raise exception`.
 *   node scripts/prove-payment-slip.mjs        # test (dev) project
 * 1 the constraint takes a payment_slip on a bill and refuses it on a clinic_visit; a report stays visit-only
 * 2 record_attachment refuses a slip on a clinic visit with attachment.purpose_invalid
 * 3 expense_report: a bill with one receipt and one slip counts ONE receipt and ONE slip; a bill with only a slip counts no receipt
 */
import { exitWith } from "./lib/exit.mjs";
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
const { name: envName } = parseEnvArg(process.argv.slice(2));
const env = loadEnv(envName);
const ref = projectRef(env);
const harness = `
begin;
do $$
declare
  v_bill uuid; v_shelter uuid; v_day date; v_n int; v_r record; v_ok boolean; v_uid uuid; v_role uuid;
begin
  select b.id, b.shelter_id, b.bill_date into v_bill, v_shelter, v_day from bills b join bill_lines l on l.bill_id = b.id
   where b.voided_at is null and not exists (select 1 from attachments a0 where a0.owner_id = b.id) and not exists (select 1 from bill_lines vl where vl.bill_id = b.id and vl.clinic_visit_id is not null) and l.amount is not null and l.kind_id is not null and b.bill_date is not null limit 1;
  if v_bill is null then raise exception 'harness needs one priced bill on this database'; end if;
  insert into attachments (owner_type, owner_id, drive_file_id, file_name, purpose, shelter_id) values ('bill', v_bill, 'x-receipt', 'r.jpg', 'bill', v_shelter);
  insert into attachments (owner_type, owner_id, drive_file_id, file_name, purpose, shelter_id) values ('bill', v_bill, 'x-slip', 's.jpg', 'payment_slip', v_shelter);
  -- 1
  begin
    insert into attachments (owner_type, owner_id, drive_file_id, purpose, shelter_id) values ('clinic_visit', gen_random_uuid(), 'x', 'payment_slip', v_shelter);
    raise exception 'FAIL 1: a slip on a visit was accepted';
  exception when check_violation then null; end;
  begin
    insert into attachments (owner_type, owner_id, drive_file_id, purpose, shelter_id) values ('bill', gen_random_uuid(), 'x', 'report', v_shelter);
    raise exception 'FAIL 1b: a report on a bill was accepted';
  exception when check_violation then null; end;
  -- 2
  begin
    perform record_attachment('clinic_visit', gen_random_uuid(), 'y', 'y.jpg', null, null, null, 'payment_slip');
    raise exception 'FAIL 2: record_attachment took a slip on a visit';
  exception when others then if sqlerrm <> 'attachment.purpose_invalid' then raise exception 'FAIL 2: got %', sqlerrm; end if; end;
  -- 3
  v_uid := gen_random_uuid();
  insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'harness-0542@example.invalid', '{}'::jsonb, '{}'::jsonb, now(), now());
  insert into roles (key, name, kind, shelter_id) values ('h0542_expenses', 'h expenses', 'custom', v_shelter) returning id into v_role;
  insert into role_cards (role_id, card, shelter_id) values (v_role, 'view_expenses', v_shelter);
  insert into user_roles (user_id, role_id, shelter_id) values (v_uid, v_role, v_shelter);
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', json_build_object('x-shelter-id', v_shelter)::text, true);
  execute 'set local role authenticated';
  select count(*) filter (where receipt_count = 1 and payment_slip_count = 1) into v_n from expense_report(v_day, v_day) where bill_id = v_bill;
  if v_n < 1 then raise exception 'FAIL 3: bill with a receipt and a slip did not read 1 receipt + 1 slip'; end if;
  execute 'reset role';
  delete from attachments where owner_id = v_bill and purpose = 'bill' and drive_file_id = 'x-receipt';
  execute 'set local role authenticated';
  select count(*) filter (where receipt_count = 0 and receipt_file_id is null and payment_slip_count = 1) into v_n from expense_report(v_day, v_day) where bill_id = v_bill;
  if v_n < 1 then raise exception 'FAIL 3b: a slip alone was counted as a receipt'; end if;
  raise exception 'PROVEN';
end $$;
rollback;`;
const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query: harness }),
});
const text = await res.text();
console.log(text.includes("PROVEN") ? "payment-slip: all claims proven (rolled back)" : "NOT PROVEN: " + text.slice(0, 600));
await exitWith(text.includes("PROVEN") ? 0 : 1);
