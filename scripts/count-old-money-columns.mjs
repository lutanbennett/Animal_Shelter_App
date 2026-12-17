// exit-ok: its only process.exit is a top-level usage check before the fetch
// READ ONLY. Counts what the three old money columns hold before expense_report stops reading them (#bdsln t17):
// stock_deliveries.amount, stock_receipts.cost (receipts not on a delivery) and clinic_visits.cost. Per shelter and column:
// rows with a value, and rows with a value but NO bill line pointing at them on a live bill (what the report would lose).
// Of those, "same_day_amount" also has a live bill of the same day and amount, so is probably the same money typed twice.
// Counts only: no amounts, names or notes are printed, because the repo is public.
// Usage: node scripts/count-old-money-columns.mjs --env test|uat|production
import { loadEnv, projectRef } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";

const name = process.argv[process.argv.indexOf("--env") + 1];
if (!process.argv.includes("--env") || !["test", "uat", "production"].includes(name)) {
  console.error("Usage: node scripts/count-old-money-columns.mjs --env test|uat|production");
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

// The row filters match expense_report's own (0551): change one and change the other.
const out = await rows(`
  with old as (
    select 'stock_deliveries.amount' as col, s.shelter_id, s.amount as amt,
           coalesce(s.bill_date, (s.received_at at time zone 'Asia/Bangkok')::date) as d,
           exists (select 1 from bill_lines l join bills b on b.id = l.bill_id
                     join stock_receipts r on r.id = l.stock_receipt_id
                    where r.delivery_id = s.id and l.amount is not null and b.voided_at is null) as linked,
           (s.kind_id is not null) as reported
      from stock_deliveries s where s.amount is not null
    union all
    select 'stock_receipts.cost', r.shelter_id, r.cost, (r.received_at at time zone 'Asia/Bangkok')::date,
           exists (select 1 from bill_lines l join bills b on b.id = l.bill_id
                    where l.stock_receipt_id = r.id and l.amount is not null and b.voided_at is null),
           true
      from stock_receipts r where r.delivery_id is null and r.cost is not null
    union all
    select 'clinic_visits.cost', v.shelter_id, v.cost, (v.appointment_date at time zone 'Asia/Bangkok')::date,
           exists (select 1 from bill_lines l join bills b on b.id = l.bill_id
                    where l.clinic_visit_id = v.id and l.amount is not null and b.voided_at is null),
           true
      from clinic_visits v where v.archived_at is null and v.status <> 'cancelled' and v.cost is not null
  )
  select sh.key as shelter, o.col as "column",
         count(*)::int as with_value,
         count(*) filter (where not o.linked)::int as no_bill_line,
         count(*) filter (where not o.linked and o.reported and o.amt <> 0)::int as moves_a_total,
         count(*) filter (where not o.linked and o.reported and o.amt <> 0 and exists (
           select 1 from bills b where b.shelter_id = o.shelter_id and b.voided_at is null and b.bill_date = o.d and b.amount = o.amt))::int as same_day_amount
    from old o join shelters sh on sh.id = o.shelter_id
   group by 1, 2 order by 1, 2`);
if (out.length) console.table(out);
else console.log("None of the three columns holds a value.");
console.log(`Rows that would leave a total: ${out.reduce((n, r) => n + r.moves_a_total, 0)}.`);
