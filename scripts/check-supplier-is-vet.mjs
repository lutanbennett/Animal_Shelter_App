// Read-only check for 0566 against DEV only: suppliers.is_vet equals what save_bill() used to infer (the vet_appointment
// kind in the supplier's own ticked list) for every supplier, so no bill's VAT changed when the column landed.
//   node scripts/check-supplier-is-vet.mjs        (repo root; dev only)
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { exitWith } from "./lib/exit.mjs";
const root = process.cwd();
const { loadEnv, projectRef } = await import(pathToFileURL(join(root, "scripts/lib/env.mjs")).href);
const env = loadEnv("test");
const ref = projectRef(env);
if (ref !== "qxkmhwybjggxvsfxsxbd") throw new Error(`refusing: ${ref} is not the dev project`);
const sql = `select count(*)::int as suppliers,
  count(*) filter (where s.is_vet)::int as marked,
  count(*) filter (where s.is_vet is distinct from exists (select 1 from supplier_kinds sk join bill_kinds k on k.id = sk.kind_id
                     where sk.supplier_id = s.id and k.key = 'vet_appointment'))::int as differs
  from suppliers s`;
const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: "POST",
  headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
  body: JSON.stringify({ query: sql }),
});
const rows = await res.json();
console.log(JSON.stringify(rows));
const r = rows[0];
if (!r) { console.log("FAIL: no answer"); await exitWith(1); }
console.log(r.differs === 0 ? `ok - ${r.marked} of ${r.suppliers} suppliers marked is_vet; none differs from the old inference` : `FAIL - ${r.differs} suppliers differ`);
await exitWith(r.differs === 0 ? 0 : 1);
