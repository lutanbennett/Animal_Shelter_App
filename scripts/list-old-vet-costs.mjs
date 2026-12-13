// exit-ok: its only process.exit is a top-level usage check before the fetch
// READ ONLY. Lists the vet money still held the old way, to be re-entered by hand as bills (#bdsln step 6):
// clinic visits with a typed cost and no standing bill line, and vet-type rows in general_bills.
// Usage: node scripts/list-old-vet-costs.mjs --env test|uat|production
import { loadEnv, projectRef } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";

const name = process.argv[process.argv.indexOf("--env") + 1];
if (!process.argv.includes("--env") || !["test", "uat", "production"].includes(name)) {
  console.error("Usage: node scripts/list-old-vet-costs.mjs --env test|uat|production");
  process.exit(2);
}
const env = loadEnv(name);
const wrong = wrongDatabase(name, env.NEXT_PUBLIC_SUPABASE_URL);
if (wrong) throw new Error(wrong);

async function rows(query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: `begin read only; ${query}; commit;` }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

const visits = await rows(`
  select s.key as shelter, r.name as animal, (v.appointment_date at time zone 'Asia/Bangkok')::date::text as day,
         c.name as clinic, v.status::text as status, v.cost
    from clinic_visits v join residents r on r.id = v.resident_id join shelters s on s.id = v.shelter_id
    left join clinics c on c.id = v.clinic_id
   where v.cost is not null and v.archived_at is null and v.status <> 'cancelled'
     and not exists (select 1 from bill_lines l join bills b on b.id = l.bill_id
                      where l.clinic_visit_id = v.id and l.amount is not null and b.voided_at is null)
   order by 1, 3, 2`);
const bills = await rows(`
  select s.key as shelter, g.bill_date::text as day, g.amount, g.note
    from general_bills g join bill_kinds k on k.id = g.kind_id join shelters s on s.id = g.shelter_id
   where k.key = 'vet_appointment' and g.voided_at is null
   order by 1, 2`);
console.log(`Visits with a typed cost and no bill line: ${visits.length}`);
if (visits.length) console.table(visits);
console.log(`Old vet bills (general_bills): ${bills.length}`);
if (bills.length) console.table(bills);
