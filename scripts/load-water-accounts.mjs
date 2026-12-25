// exit-ok: stop() exits only before any request is open
// Create the shelter's WATER accounts, each on its property (#bbase t40). scripts/load-properties.mjs makes one PEA account per property and stops
// when a property appears twice; a property may hold several water accounts (Ed's House has two), so this is a sibling that allows it.
//   node scripts/load-water-accounts.mjs <water-accounts.csv> [--env uat|production] [--apply]
// The CSV is PRIVATE (the main checkout's .local/). Columns by name: village, "name on the bill", "account reference", "meter number", property, label.
// The supplier is "<village> water supply" (three water companies = three supplier names); label and meter go in the account's note.
// A row whose property does not exist is refused by count. Without --apply it only reads. With --apply it writes in one transaction; re-running creates nothing.
// An account already there is found by supplier + reference, or by supplier + property when the row has no reference. Prints counts only.
import { readFileSync } from "node:fs";
import { loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { scriptShelterId, requireShelter } from "./lib/shelter-env.mjs";
import { parseCsv } from "../src/lib/csv-read.ts";

const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const apply = argv.includes("--apply");
const file = argv.find((a) => !a.startsWith("--"));
function stop(message) { console.log(JSON.stringify({ ok: false, error: message }, null, 2)); process.exit(2); }
if (!file) stop("usage: node scripts/load-water-accounts.mjs <water-accounts.csv> [--env uat|production] [--apply]");
const env = loadEnv(envName);
const wrong = wrongDatabase(envName, env.NEXT_PUBLIC_SUPABASE_URL);
if (wrong) stop(wrong);
if (!env.SUPABASE_ACCESS_TOKEN) stop("SUPABASE_ACCESS_TOKEN is required.");
await requireShelter(env, envName);
const shelter = scriptShelterId(env, envName);
if (!shelter) stop("no shelter id for this environment.");
const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
const lc = (s) => String(s ?? "").trim().toLowerCase();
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
const [cVillage, cRef, cMeter, cProp, cLabel] = ["village", "account reference", "meter number", "property", "label"].map(col);
if ([cVillage, cProp].some((c) => c < 0)) stop("the CSV needs 'village' and 'property' columns.");
const wanted = rows.filter((r) => (r[cProp] ?? "").trim()).map((r) => ({
  supplier: `${r[cVillage].trim()} water supply`,
  ref: cRef >= 0 ? (r[cRef] ?? "").trim() : "",
  property: r[cProp].trim(),
  note: [cLabel >= 0 ? (r[cLabel] ?? "").trim() : "", cMeter >= 0 && (r[cMeter] ?? "").trim() ? `meter ${r[cMeter].trim()}` : ""].filter(Boolean).join("; "),
}));

const prem = await query(`select id, name from premises where shelter_id = ${q(shelter)}`);
const [kind] = await query(`select id from bill_kinds where key = 'utility_water' and shelter_id = ${q(shelter)}`);
if (!kind) stop("this shelter has no Water bill type.");
const have = await query(`select a.supplier, a.account_ref, a.premises_id from bill_accounts a where a.shelter_id = ${q(shelter)} and a.archived_at is null`);
const propId = (name) => prem.find((p) => lc(p.name) === lc(name))?.id;
const missingProperty = wanted.filter((a) => !propId(a.property));
const todo = wanted.filter((a) => propId(a.property) && !have.some((h) => lc(h.supplier) === lc(a.supplier) && (a.ref ? lc(h.account_ref) === lc(a.ref) : h.premises_id === propId(a.property))));
if (apply && missingProperty.length === 0 && todo.length) {
  await query([
    "begin;", `select set_config('request.headers', json_build_object('x-shelter-id', ${q(shelter)})::text, true);`,
    ...todo.map((a) => `insert into bill_accounts (premises_id, kind_id, supplier, account_ref, note) values (${q(propId(a.property))}, ${q(kind.id)}, ${q(a.supplier)}, ${a.ref ? q(a.ref) : "null"}, ${a.note ? q(a.note) : "null"});`),
    "commit;",
  ].join("\n"));
}
const after = apply ? (await query(`select count(*)::int n from bill_accounts where shelter_id = ${q(shelter)} and kind_id = ${q(kind.id)} and archived_at is null`))[0].n : null;
console.log(JSON.stringify({ ok: missingProperty.length === 0, mode: apply ? "applied" : "dry-run (nothing written)", env: envName ?? "test", accountsInFile: wanted.length, accountsToCreate: todo.length, alreadyThere: wanted.length - todo.length - missingProperty.length, propertyMissing: missingProperty.length, waterAccountsAfter: after }, null, 2));
process.exit(missingProperty.length ? 2 : 0);
