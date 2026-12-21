// #regst t6: proves migration 0593 (a bill, a payment and the due lists take the SHELTER's day, not the database session's).
// Dev only. One transaction that ends in a rollback and a deliberate raise carrying the evidence, so nothing can commit.
// (Kept apart from check-shelter-dates.mjs, which makes no network call.)
//
// The fault is at 00:00-07:00 Thai, when the UTC session's current_date is still yesterday. Rather than wait for that hour, the
// harness picks, from three session zones, one where current_date differs from shelter_today() RIGHT NOW (UTC from 17:00Z,
// Pacific/Kiritimati from 10:00Z, Etc/GMT+12 before 12:00Z, so one always does) and saves with no date under it. That is
// the same fault as 01:00 Thai with the session at UTC.
//
//   node scripts/check-midnight-dates.mjs     (from the repo root; dev only)
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const { loadEnv, projectRef } = await import(pathToFileURL(join(root, "scripts/lib/env.mjs")).href);
const env = loadEnv("test");
const ref = projectRef(env);
if (ref !== "qxkmhwybjggxvsfxsxbd") throw new Error(`refusing: ${ref} is not the dev project`);

const sql = `
begin;
do $h$
declare
  z text; v_today date := shelter_today(); v_bill date; v_paid date; v_fn text; n text; v_used text;
  v_b uuid; v_r uuid;
begin
  foreach z in array array['UTC', 'Pacific/Kiritimati', 'Etc/GMT+12'] loop
    perform set_config('timezone', z, true);
    if current_date <> v_today then v_used := z; exit; end if;
  end loop;
  if v_used is null then raise exception 'FAIL no session zone gives a different current_date'; end if;

  insert into bills (shelter_id, amount) values ((select id from shelters limit 1), 1) returning id, bill_date into v_b, v_bill;
  if v_bill <> v_today then raise exception 'FAIL bills.bill_date % <> shelter_today() % under %', v_bill, v_today, v_used; end if;
  insert into bill_remittances (shelter_id, paid_to_contact_id, amount) values ((select id from shelters limit 1), (select id from contacts limit 1), 1) returning id, paid_on into v_r, v_paid;
  if v_paid <> v_today then raise exception 'FAIL bill_remittances.paid_on % <> shelter_today() % under %', v_paid, v_today, v_used; end if;

  -- the bodies no longer carry the session date or a written zone
  for n in select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
     and p.proname in ('save_bill','remit_bills','bill_payees','assign_pending_photo','close_deposit','receive_invoice')
     and pg_get_functiondef(p.oid) ~* 'current_date|asia/bangkok' loop
    raise exception 'FAIL % still names current_date or Asia/Bangkok', n;
  end loop;
  for n in select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace
     and c.relname in ('vaccination_due','blood_test_next_due','records_awaiting_document')
     and pg_get_viewdef(c.oid) ~* 'current_date|asia/bangkok' loop
    raise exception 'FAIL view % still names current_date or Asia/Bangkok', n;
  end loop;

  raise exception 'HARNESS-OK session=% current_date=% shelter_today=% bill_date=% paid_on=%', v_used, current_date, v_today, v_bill, v_paid;
end;
$h$;
rollback;
`;

const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: "POST",
  headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
  body: JSON.stringify({ query: sql }),
});
const text = await res.text();
let msg = text;
try { msg = JSON.parse(text).message ?? text; } catch {}
console.log(`status ${res.status}`);
console.log(msg);
// exitCode, not exit(): exiting straight after fetch trips a libuv assertion on Windows.
process.exitCode = /HARNESS-OK/.test(msg) ? 0 : 1;
