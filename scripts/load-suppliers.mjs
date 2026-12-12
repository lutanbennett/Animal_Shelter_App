// exit-ok: stop() exits only before any request is open
// Create the suppliers and their branches from a filled supplier map (#bbase task 6).
//   node scripts/load-suppliers.mjs <map.csv> [--env production] [--apply]
// Reads the map's "supplier name" and "supplier location" columns (the file bills-import-convert.mjs writes as <out>.suppliers.csv).
// Without --apply it reads the database and prints what it WOULD create; nothing is written. With --apply it writes in one
// transaction. Re-running creates nothing (matched by name, case-folded). It writes ONLY suppliers and supplier_locations: no
// bill_accounts, so kind_id is never set (#bbase task 5). A map with "branch code" and "suburb" columns sets them on new branches and fills a blank on one already there.
// Codes go in before the import or after it is finished, never between runs (docs/decisions/2026-12-11-bills-supplier-map-two-columns.md).
import { readFileSync } from "node:fs";
import { loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { appEnvForSupabaseUrl } from "../src/lib/app-env.ts";
import { scriptShelterId } from "./lib/shelter-env.mjs";
import { readPairs, plan } from "./lib/supplier-load.mjs";

const LIVE_REF = "dbkodyyxxhtygxcxmfcu";
const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const apply = argv.includes("--apply");
const file = argv.find((a) => !a.startsWith("--"));
function stop(message, code = 2) {
  console.log(JSON.stringify({ ok: false, error: message }, null, 2));
  process.exit(code);
}
if (!file) stop("usage: node scripts/load-suppliers.mjs <map.csv> [--env production] [--apply]");
if (envName === "uat") stop("There is no UAT database yet.");
const live = envName === "production";
const env = loadEnv(envName);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const right = live ? Boolean(url) && appEnvForSupabaseUrl(url) === "production" && refOf(env) === LIVE_REF : Boolean(url) && appEnvForSupabaseUrl(url) === "dev";
if (!right) stop(`NEXT_PUBLIC_SUPABASE_URL (${url ?? "not set"}) is not the ${live ? "live" : "test"} database.`);
if (!env.SUPABASE_ACCESS_TOKEN) stop("SUPABASE_ACCESS_TOKEN is required.");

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
const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
const shelter = scriptShelterId(env, envName ?? "test");
const inShelter = `select set_config('request.headers', json_build_object('x-shelter-id', ${q(shelter)})::text, true);`;

const pairs = readPairs(readFileSync(file, "utf8"));
const suppliers = await query(`select id, name from suppliers where shelter_id = ${q(shelter)}`);
const locations = await query(`select supplier_id, name, branch_code, suburb from supplier_locations where shelter_id = ${q(shelter)}`);
const p = plan(pairs, { suppliers, locations });
const counts = { pairs: pairs.length, suppliersToCreate: p.suppliers.length, locationsToCreate: p.locations.length, locationsToFill: p.updates.length, alreadyThere: p.already };
if (apply && (p.suppliers.length || p.locations.length || p.updates.length)) {
  const sql = [
    "begin;",
    inShelter,
    ...p.suppliers.map((n) => `insert into suppliers (name) select ${q(n)} where not exists (select 1 from suppliers where lower(btrim(name)) = lower(btrim(${q(n)})));`),
    ...p.locations.map(
      (l) => `insert into supplier_locations (supplier_id, name, branch_code, suburb) select s.id, ${q(l.name)}, ${l.code ? q(l.code) : "null"}, ${l.suburb ? q(l.suburb) : "null"} from suppliers s where lower(btrim(s.name)) = lower(btrim(${q(l.supplier)})) and not exists (select 1 from supplier_locations x where x.supplier_id = s.id and ${l.code ? `lower(btrim(x.branch_code)) = lower(btrim(${q(l.code)}))` : `lower(btrim(x.name)) = lower(btrim(${q(l.name)}))`});`,
    ),
    // Fill a blank code or suburb on a branch that is already there; a value somebody entered is never overwritten.
    ...p.updates.map(
      (u) => `update supplier_locations x set branch_code = coalesce(x.branch_code, ${u.branch_code ? q(u.branch_code) : "null"}), suburb = coalesce(x.suburb, ${u.suburb ? q(u.suburb) : "null"}) from suppliers s where s.id = x.supplier_id and lower(btrim(s.name)) = lower(btrim(${q(u.supplier)})) and lower(btrim(x.name)) = lower(btrim(${q(u.name)}));`,
    ),
    "commit;",
  ].join("\n");
  await query(sql);
}
console.log(JSON.stringify({ ok: true, mode: apply ? "applied" : "dry-run (nothing written)", env: envName ?? "test", ...counts }, null, 2));
process.exit(0);
