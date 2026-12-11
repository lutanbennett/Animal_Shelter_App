// exit-ok: stop() exits only before any request is open
// Delete named supplier rows that should never have existed, after proving nothing points at them (#bbase).
//   node scripts/delete-stale-suppliers.mjs --name "PetMart" --name "Namping" [--env production] [--apply]
//
// WHY THIS EXISTS, AND WHY IT IS NOT A DELETE BUTTON. Suppliers are archived, never deleted: 0335 created a
// delete policy and 0338 DROPPED it on purpose ("Suppliers are archived, never deleted"), so RLS refuses a
// delete for every login, Admin included - Admin's bypass lives inside has_permission(), which only a policy
// calls. That decision stands. What this script does is a one-off correction of rows created in error, run by
// hand from a developer's machine through the service role, which bypasses RLS. Lutan asked for it on
// 2026-12-11 after a bulk supplier load left stale duplicates behind
// (docs/decisions/2026-12-11-delete-stale-suppliers.md). Deliberately NOT done by temporarily re-adding the
// policy: that would open deletion to everyone holding suppliers.directory for as long as it was in place,
// and leave something that has to be remembered and removed.
//
// IT REFUSES RATHER THAN DISCOVERS. Every foreign key to suppliers fires the same way for a service-role
// delete as for any other, and two of them lose data quietly:
//   shelter_friends.supplier_id     on delete CASCADE   -> the friend/partner record goes with it
//   stock_receipts.supplier_id      on delete SET NULL  -> history silently forgets who supplied it
//   stock_deliveries.supplier_id    on delete SET NULL  -> the same
//   supplier_locations.supplier_id  NO ACTION           -> the delete is blocked (a branch holds it)
//   merch_products / merch_supplier_emails / merch_order_parts   on delete RESTRICT -> blocked
// So this reads every one of them first and skips any row that is referenced at all. --i-know-it-is-referenced
// lets a referenced row through, one row at a time by name, and prints what it is about to break.
//
// A delete here is recorded: suppliers carries the audit_suppliers trigger (0335), so audit_log keeps the whole
// old row with the actor and the time. That is the recovery route, and it needs an Admin to read it.
import { loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { appEnvForSupabaseUrl } from "../src/lib/app-env.ts";
import { scriptShelterId } from "./lib/shelter-env.mjs";
import { planFor, REFERENCES } from "./lib/stale-suppliers.mjs";

const LIVE_REF = "dbkodyyxxhtygxcxmfcu";
const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const apply = argv.includes("--apply");
const force = argv.includes("--i-know-it-is-referenced");
const names = [];
for (let i = 0; i < argv.length; i++) if (argv[i] === "--name" && argv[i + 1]) names.push(argv[++i]);

function stop(message, code = 2) {
  console.log(JSON.stringify({ ok: false, error: message }, null, 2));
  process.exit(code);
}
if (!names.length) stop('usage: node scripts/delete-stale-suppliers.mjs --name "<supplier>" [--name …] [--env production] [--apply]');
const known = ["--apply", "--i-know-it-is-referenced", "--name", "--env"];
const unknown = argv.filter((a, i) => a.startsWith("--") && !known.includes(a) && argv[i - 1] !== "--name");
if (unknown.length) stop(`unknown flag(s): ${unknown.join(", ")}`);
if (envName === "uat") stop("There is no UAT database yet.");

const live = envName === "production";
const env = loadEnv(envName);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const right = live
  ? Boolean(url) && appEnvForSupabaseUrl(url) === "production" && refOf(env) === LIVE_REF
  : Boolean(url) && appEnvForSupabaseUrl(url) === "dev";
if (!right) stop(`NEXT_PUBLIC_SUPABASE_URL (${url ?? "not set"}) is not the ${live ? "live" : "test"} database.`);
if (!env.SUPABASE_ACCESS_TOKEN) stop("SUPABASE_ACCESS_TOKEN is required.");
const shelter = scriptShelterId(env, envName ?? "test");
if (!shelter) stop(`No shelter id: set ${live ? "SHELTER_ID" : "DEV_SHELTER_ID"}. Without it every read returns nothing.`);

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


const rows = await query(
  `select id, name, created_at, archived_at is not null as archived from suppliers where shelter_id = ${q(shelter)}`,
);
// Read every reference once per row, then let the pure half decide. Nothing is deleted while this runs.
const refCache = new Map();
for (const r of rows) {
  const found = [];
  for (const ref of REFERENCES) {
    const [{ n }] = await query(`select count(*)::int as n from ${ref.table} where ${ref.column} = ${q(r.id)}`);
    if (n > 0) found.push({ ...ref, rows: n });
  }
  refCache.set(r.id, found);
}
const plan = planFor({ names, rows, refs: (id) => refCache.get(id) ?? [], force });

const toDelete = plan.filter((p) => p.go);
const result = {
  ok: true,
  mode: apply ? "applied" : "dry-run (nothing deleted)",
  env: envName ?? "test",
  asked: names.length,
  willDelete: toDelete.length,
  skipped: plan.length - toDelete.length,
  plan,
};

if (apply && toDelete.length) {
  const statements = [
    "begin;",
    `select set_config('request.headers', json_build_object('x-shelter-id', ${q(shelter)})::text, true);`,
    ...toDelete.map((p) => `delete from suppliers where id = ${q(p.id)} and shelter_id = ${q(shelter)};`),
    "commit;",
  ];
  await query(statements.join("\n"));
  const left = await query(
    `select count(*)::int as n from suppliers where shelter_id = ${q(shelter)} and id in (${toDelete.map((p) => q(p.id)).join(", ")})`,
  );
  result.stillThere = left[0].n;
  if (left[0].n !== 0) {
    result.ok = false;
    result.error = `${left[0].n} of the rows is still there after the delete — read the plan above and stop.`;
  }
}
console.log(JSON.stringify(result, null, 2));
// exitCode rather than exit(): a hard exit with the fetch keep-alive handle still open trips a libuv
// assertion on Windows, which reads as a crash in CI output.
process.exitCode = result.ok ? 0 : 1;
