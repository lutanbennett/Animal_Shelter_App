// exit-ok: stop() exits only before any request is open
// Create the shelter's properties and their electricity accounts (#bbase t37, t38).
//   node scripts/load-properties.mjs <accounts.csv> [--env uat|production] [--apply]
// The CSV is PRIVATE (the main checkout's .local/): "name in PEA app" (LCA <Property>), "customer number". A row named UNKNOWN gets nothing.
// Without --apply it only reads and prints counts. With --apply it writes in one transaction; re-running creates nothing.
// Prints counts only: no customer number, name or address reaches the console.
import { readFileSync } from "node:fs";
import { loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { scriptShelterId, requireShelter } from "./lib/shelter-env.mjs";
import { parseCsv } from "../src/lib/csv-read.ts";

const PROPERTIES = ["Shelter", "Guesthouse", "Ed's House", "Happy Hill", "Water pump"];
const SUPPLIER = "PEA";
const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const apply = argv.includes("--apply");
const file = argv.find((a) => !a.startsWith("--"));
function stop(message) { console.log(JSON.stringify({ ok: false, error: message }, null, 2)); process.exit(2); }
if (!file) stop("usage: node scripts/load-properties.mjs <accounts.csv> [--env uat|production] [--apply]");
const env = loadEnv(envName);
const wrong = wrongDatabase(envName, env.NEXT_PUBLIC_SUPABASE_URL);
if (wrong) stop(wrong);
if (!env.SUPABASE_ACCESS_TOKEN) stop("SUPABASE_ACCESS_TOKEN is required.");
await requireShelter(env, envName);
const shelter = scriptShelterId(env, envName);
if (!shelter) stop("no shelter id for this environment.");
const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
async function query(statement) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${refOf(env)}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: statement }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(text);
  return text ? JSON.parse(text) : [];
}

const parsed = parseCsv(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
if (!parsed.ok) stop("the CSV could not be read: " + parsed.reason);
const [head, ...rows] = parsed.rows;
const col = (n) => head.findIndex((h) => h.trim().toLowerCase() === n);
const [cName, cNo] = [col("name in pea app"), col("customer number")];
if (cName < 0 || cNo < 0) stop("the CSV needs 'name in PEA app' and 'customer number' columns.");
const accounts = [];
for (const r of rows) {
  const prop = (r[cName] ?? "").trim().replace(/^LCA\s+/i, "");
  const match = PROPERTIES.find((p) => p.toLowerCase() === prop.toLowerCase());
  if (match && (r[cNo] ?? "").trim()) accounts.push({ property: match, ref: r[cNo].trim() });
}
if (new Set(accounts.map((a) => a.property)).size !== accounts.length) stop("a property appears twice in the CSV.");

const inShelter = `select set_config('request.headers', json_build_object('x-shelter-id', ${q(shelter)})::text, true);`;
const havePrem = await query(`select name from premises where shelter_id = ${q(shelter)}`);
const haveAcc = await query(`select account_ref from bill_accounts where shelter_id = ${q(shelter)} and supplier = ${q(SUPPLIER)}`);
const lc = (s) => String(s).trim().toLowerCase();
const newProps = PROPERTIES.filter((p) => !havePrem.some((x) => lc(x.name) === lc(p)));
const newAccs = accounts.filter((a) => !haveAcc.some((x) => lc(x.account_ref) === lc(a.ref)));
if (apply && (newProps.length || newAccs.length)) {
  await query([
    "begin;", inShelter,
    ...newProps.map((p) => `insert into premises (name) select ${q(p)} where not exists (select 1 from premises where lower(btrim(name)) = ${q(lc(p))});`),
    ...newAccs.map((a) => `insert into bill_accounts (premises_id, kind_id, supplier, account_ref) select p.id, (select id from bill_kinds where key = 'utility_electricity' and shelter_id = ${q(shelter)}), ${q(SUPPLIER)}, ${q(a.ref)} from premises p where p.shelter_id = ${q(shelter)} and lower(btrim(p.name)) = ${q(lc(a.property))} and not exists (select 1 from bill_accounts where supplier = ${q(SUPPLIER)} and account_ref = ${q(a.ref)});`),
    "commit;",
  ].join("\n"));
}
const after = apply ? await query(`select (select count(*) from premises where shelter_id = ${q(shelter)}) p, (select count(*) from bill_accounts a join premises x on x.id = a.premises_id where a.shelter_id = ${q(shelter)} and a.supplier = ${q(SUPPLIER)} and a.kind_id is not null) a`) : null;
console.log(JSON.stringify({ ok: true, mode: apply ? "applied" : "dry-run (nothing written)", env: envName ?? "test", propertiesToCreate: newProps.length, accountsToCreate: newAccs.length, accountsInFile: accounts.length, after }, null, 2));
process.exit(0);
