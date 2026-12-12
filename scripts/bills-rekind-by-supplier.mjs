// Give bills ALREADY LOADED the kind the supplier map's "kind" column names for their supplier, in place (#blimp). The other half of
// bills-import-convert.mjs's override: load-bills.mjs only adds, so a reload would duplicate every bill.
//   node scripts/bills-rekind-by-supplier.mjs <map.csv> [--env uat|production] [--from Medicine] [--apply]
// Dry run by default. Moves only general bills, not voided, whose kind is --from (so a bill someone re-typed by hand is left alone).
// One transaction, audited by the bills' own trigger, correction_reason filled. Re-runnable. Prints counts only, never a supplier or amount.
// Needs SHELTER_ID (test: DEV_SHELTER_ID). A production write needs a person at the keyboard.
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { scriptShelterId } from "./lib/shelter-env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { readSupplierMap } from "./bills-import-convert.mjs";

const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const apply = argv.includes("--apply");
const fromAt = argv.indexOf("--from");
const from = fromAt > -1 ? argv[fromAt + 1] : "Medicine";
const file = argv.find((a, i) => !a.startsWith("--") && argv[i - 1] !== "--from");

async function main() {
  if (!file) throw new Error("usage: node scripts/bills-rekind-by-supplier.mjs <map.csv> [--env uat|production] [--from Medicine] [--apply]");
  const env = loadEnv(envName);
  const wrong = wrongDatabase(envName, env.NEXT_PUBLIC_SUPABASE_URL);
  if (wrong) throw new Error(wrong);
  if (envName === "production" && apply && !process.stdin.isTTY) throw new Error("A production write needs a person at the keyboard. Nothing was done.");
  const shelter = scriptShelterId(env, envName);
  if (!shelter) throw new Error("no shelter id for this environment (DEV_SHELTER_ID / SHELTER_ID).");
  const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
  const query = async (sql) => {
    const r = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, { method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query: sql }) });
    const t = await r.text();
    if (!r.ok) throw new Error(`database: ${t.slice(0, 300)}`);
    return t ? JSON.parse(t) : [];
  };
  const wanted = new Map(); // kind label -> supplier names, lower case
  for (const m of readSupplierMap(file).values()) if (m.kind) wanted.set(m.kind, new Set([...(wanted.get(m.kind) ?? []), m.name.toLowerCase()]));
  if (!wanted.size) throw new Error('the map has no filled "kind" cell: nothing to do (is this the right file?).');

  const kinds = await query(`select id, label from bill_kinds where shelter_id = ${q(shelter)} and archived_at is null`);
  const kindId = (label) => {
    const found = kinds.filter((k) => k.label === label);
    if (found.length !== 1) throw new Error(`need exactly one kind called "${label}", found ${found.length}`);
    return found[0].id;
  };
  const statements = [];
  for (const [label, names] of wanted) {
    const match = `b.shelter_id = ${q(shelter)} and b.voided_at is null and b.kind_id = ${q(kindId(from))}::uuid and b.account_id in (
      select a.id from bill_accounts a left join supplier_locations l on l.id = a.supplier_location_id left join suppliers s on s.id = l.supplier_id
      where a.shelter_id = ${q(shelter)} and lower(btrim(coalesce(s.name, a.supplier))) in (${[...names].map(q).join(", ")}))`;
    const [{ n }] = await query(`select count(*)::int as n from general_bills b where ${match}`);
    console.log(`${from} -> ${label}: ${n} bills (${names.size} suppliers named in the map)`);
    if (n) statements.push(`update general_bills b set kind_id = ${q(kindId(label))}::uuid, correction_reason = ${q(`Kind set from the supplier: ${label} (#blimp)`)} where ${match};`);
  }
  if (apply && statements.length) {
    await query(["begin;", `select set_config('request.headers', json_build_object('x-shelter-id', ${q(shelter)})::text, true);`, ...statements, "commit;"].join("\n"));
  }
  console.log(apply ? `applied to ${envName}` : `dry run on ${envName}: nothing written`);
}

await main().then(() => exitWith(0), async (e) => {
  console.error(e.message);
  await exitWith(1);
});
