// exit-ok: stop() exits only before any request is open
// Read-only (#mtred t5): does each electricity meter reading hang off the right account?
//   node scripts/check-electricity-readings.mjs [--env uat|production]
// Three tests, each listing BILL IDS only (never a name, number or amount):
//   1. the reading's account is not the account of the bill line it came from;
//   2. the account's property is not the property of that bill line;
//   3. on one account, a reading's opening figure does not continue the previous closing figure (a reading filed under the wrong meter).
// Test 3 is a flag to look at the bill photo, not proof: a meter swap or a skipped month also breaks the chain.
import { loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { scriptShelterId } from "./lib/shelter-env.mjs";
const { name: envName } = parseEnvArg(process.argv.slice(2));
const env = loadEnv(envName);
const wrong = wrongDatabase(envName, env.NEXT_PUBLIC_SUPABASE_URL);
if (wrong) { console.log(wrong); process.exit(2); }
const shelter = scriptShelterId(env, envName);
if (!shelter) { console.log("no shelter id for this environment."); process.exit(2); }
async function query(statement) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${refOf(env)}/database/query`, { method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query: statement }) });
  const text = await res.text();
  if (!res.ok) throw new Error(text);
  return JSON.parse(text);
}
const S = `'${shelter}'`;
const base = `from meter_readings r join bill_lines l on l.id = r.bill_line_id join bill_accounts a on a.id = r.account_id where r.shelter_id = ${S} and a.supplier = 'PEA'`;
const [{ n }] = await query(`select count(*)::int n ${base}`);
const accountMismatch = await query(`select distinct l.bill_id ${base} and l.account_id is distinct from r.account_id`);
const premisesMismatch = await query(`select distinct l.bill_id ${base} and l.premises_id is distinct from a.premises_id`);
const chain = await query(`select bill_id from (select l.bill_id, r.opening_reading, lag(r.closing_reading) over (partition by r.account_id order by r.period_end, r.closing_reading) prev ${base} and r.opening_reading is not null and r.closing_reading is not null) t where prev is not null and opening_reading <> prev`);
console.log(JSON.stringify({ env: envName ?? "test", electricityReadingsChecked: n, accountNotTheLinesAccount: accountMismatch.map((x) => x.bill_id), propertyNotTheLinesProperty: premisesMismatch.map((x) => x.bill_id), openingDoesNotContinueTheLastClosing: chain.map((x) => x.bill_id) }, null, 1));
