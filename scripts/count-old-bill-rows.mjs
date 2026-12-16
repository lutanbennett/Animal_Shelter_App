// exit-ok: its only process.exit is a top-level usage check before the fetch
// READ ONLY. Counts what is left in the old bill tables before 0551 drops them (#bdsln step 9). Per shelter and table:
// live rows, rows voided by a person (not counted against the drop), and live rows with NO counterpart in bills/bill_lines.
// 0551 refuses to run while the last number is above zero. No amounts, names or notes are printed: the repo is public.
// Usage: node scripts/count-old-bill-rows.mjs --env test|uat|production
import { loadEnv, projectRef } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";

const name = process.argv[process.argv.indexOf("--env") + 1];
if (!process.argv.includes("--env") || !["test", "uat", "production"].includes(name)) {
  console.error("Usage: node scripts/count-old-bill-rows.mjs --env test|uat|production");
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

const [{ gone }] = await rows(`select to_regclass('public.general_bills') is null as gone`);
if (gone) {
  console.log("The old bill tables are already dropped: nothing to count.");
} else {
  // The same matching rule as the guard in supabase/migrations/0551_drop_old_bill_tables.sql: keep the two in step.
  const out = await rows(`
    with old as (
      select 'general_bills' as t, id, shelter_id, coalesce(bill_date, bill_period) as d, amount, null::uuid as job, voided_at from general_bills
      union all
      select 'utility_bills', id, shelter_id, coalesce(bill_date, bill_period, covers_month), amount, null::uuid, voided_at from utility_bills
      union all
      select 'maintenance_bills', id, shelter_id, null::date, amount, maintenance_id, voided_at from maintenance_bills
    ),
    ranked as (
      select *, row_number() over (partition by shelter_id, job, d, amount order by id) as rn from old where voided_at is null
    ),
    have as (
      select shelter_id, null::uuid as job, coalesce(bill_date, bill_period) as d, amount, count(*) as n
        from bills where voided_at is null group by 1, 2, 3, 4
      union all
      select b.shelter_id, l.maintenance_id, null::date, l.amount, count(*)
        from bill_lines l join bills b on b.id = l.bill_id where b.voided_at is null and l.maintenance_id is not null group by 1, 2, 3, 4
    )
    select s.key as shelter, o.t as "table",
           count(*) filter (where o.voided_at is null)::int as live,
           count(*) filter (where o.voided_at is not null)::int as voided,
           count(*) filter (where o.voided_at is null and r.rn > coalesce(h.n, 0))::int as no_counterpart
      from old o
      join shelters s on s.id = o.shelter_id
      left join ranked r on r.t = o.t and r.id = o.id
      left join have h on h.shelter_id = r.shelter_id and h.job is not distinct from r.job and h.d is not distinct from r.d and h.amount = r.amount
     group by 1, 2 order by 1, 2`);
  if (out.length) console.table(out);
  else console.log("All three old bill tables are empty.");
  console.log(`Live old rows with no counterpart: ${out.reduce((n, r) => n + r.no_counterpart, 0)} (0551 refuses to drop unless this is 0).`);
}
