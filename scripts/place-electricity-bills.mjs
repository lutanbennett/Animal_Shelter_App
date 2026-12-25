// exit-ok: stop() exits only before any request is open
// Give electricity bills that were loaded with no property their property and account (#blimp t46).
//   node scripts/place-electricity-bills.mjs <map.json> --fix [--env ...] [--apply]   CORRECT already-placed lines (covers_month, a property with no account, a meter reading); see scripts/lib/bill-line-fixes.mjs. Same dry-run/one-transaction/exactly-one-row rules.
//   node scripts/place-electricity-bills.mjs <map.json> [--water] [--env uat|production] [--apply]
// --water (#bbase t40): the accounts are the WATER accounts, and each entry names its own: { "amount", "date", "account_ref": "H0143" } (or "supplier" when the account has no reference).
// <map.json> is PRIVATE (the main checkout's .local/): [{ "amount": 107, "date": "2024-09-16", "property": "Guesthouse" }, ...].
// Each entry must match exactly ONE bill line that has no property and no account; the property's PEA account is the one on that property.
// Without --apply it only reads. With --apply it writes in one transaction (bill line account and property, and any meter reading on that line).
// Prints counts only.
import { readFileSync } from "node:fs";
import { loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { planEntry } from "./lib/bill-line-fixes.mjs";
import { scriptShelterId, requireShelter } from "./lib/shelter-env.mjs";
const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const apply = argv.includes("--apply");
const file = argv.find((a) => !a.startsWith("--"));
function stop(m) { console.log(JSON.stringify({ ok: false, error: m }, null, 2)); process.exit(2); }
if (!file) stop("usage: node scripts/place-electricity-bills.mjs <map.json> [--env uat|production] [--apply]");
const env = loadEnv(envName);
const wrong = wrongDatabase(envName, env.NEXT_PUBLIC_SUPABASE_URL);
if (wrong) stop(wrong);
await requireShelter(env, envName);
const shelter = scriptShelterId(env, envName);
if (!shelter) stop("no shelter id for this environment.");
const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
async function query(s) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${refOf(env)}/database/query`, { method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query: s }) });
  const t = await res.text();
  if (!res.ok) throw new Error(t);
  return t ? JSON.parse(t) : [];
}
const map = JSON.parse(readFileSync(file, "utf8"));
if (argv.includes("--fix")) {
  const plans = [], problems = [];
  for (const e of map) {
    const found = { lines: [], premises: [], readings: [] };
    if (e.line || e.date) {
      const where = e.line ? `l.id = ${q(e.line)}` : `b.bill_date = ${q(e.date)} and b.amount = ${Number(e.amount)} and lower(a.account_ref) = lower(${q(e.account_ref)})`;
      found.lines = await query(`select l.id, l.premises_id, l.account_id from bill_lines l join bills b on b.id = l.bill_id left join bill_accounts a on a.id = l.account_id where l.shelter_id = ${q(shelter)} and b.voided_at is null and ${where}`);
    }
    if (e.premises) found.premises = await query(`select id from premises where shelter_id = ${q(shelter)} and lower(name) = lower(${q(e.premises)})`);
    if (found.lines.length === 1 && e.reading) found.readings = await query(`select id from meter_readings where shelter_id = ${q(shelter)} and bill_line_id = ${q(found.lines[0].id)}`);
    const p = planEntry(e, found);
    if (p.problem) problems.push(p.problem); else plans.push(p);
  }
  const res = { env: envName ?? "test", entries: map.length, readyToFix: plans.length, problems };
  if (problems.length) { console.log(JSON.stringify({ ok: false, ...res }, null, 1)); process.exit(1); }
  if (!apply) { console.log(JSON.stringify({ ok: true, mode: "dry-run (nothing written)", ...res }, null, 1)); process.exit(0); }
  await query(["begin;", `select set_config('request.headers', json_build_object('x-shelter-id', ${q(shelter)})::text, true);`, ...plans.map((p) => p.sql), "commit;"].join("\n"));
  console.log(JSON.stringify({ ok: true, mode: "applied", ...res }, null, 1));
  process.exit(0);
}
const water = argv.includes("--water");
const accounts = await query(`select a.id, a.premises_id, p.name, a.supplier, a.account_ref from bill_accounts a join premises p on p.id = a.premises_id ${water ? "join bill_kinds k on k.id = a.kind_id and k.key = 'utility_water'" : ""} where a.shelter_id = ${q(shelter)} and ${water ? "true" : "a.supplier = 'PEA'"} and a.archived_at is null`);
const plan = [], problems = [];
for (const m of map) {
  const acc = water ? accounts.filter((a) => (m.account_ref ? (a.account_ref ?? "").toLowerCase() === m.account_ref.toLowerCase() : a.supplier.toLowerCase() === String(m.supplier).toLowerCase())) : accounts.filter((a) => a.name.toLowerCase() === m.property.toLowerCase());
  const lines = await query(`select l.id from bill_lines l join bills b on b.id = l.bill_id where l.shelter_id = ${q(shelter)} and b.amount = ${Number(m.amount)} and b.bill_date = ${q(m.date)} and l.premises_id is null and l.account_id is null and b.voided_at is null`);
  if (acc.length !== 1) problems.push("entry without exactly one matching account");
  else if (lines.length !== 1) problems.push(`${lines.length} unplaced lines match one entry (need exactly 1)`);
  else plan.push({ line: lines[0].id, account: acc[0] });
}
const out = { env: envName ?? "test", entries: map.length, readyToPlace: plan.length, problems };
if (problems.length) { console.log(JSON.stringify({ ok: false, ...out }, null, 1)); process.exit(1); }
if (!apply) { console.log(JSON.stringify({ ok: true, mode: "dry-run (nothing written)", ...out }, null, 1)); process.exit(0); }
const sql = ["begin;", `select set_config('request.headers', json_build_object('x-shelter-id', ${q(shelter)})::text, true);`,
  ...plan.flatMap((p) => [`update bill_lines set account_id = ${q(p.account.id)}, premises_id = ${q(p.account.premises_id)}, is_unallocated = false where id = ${q(p.line)} and account_id is null and premises_id is null;`, `update meter_readings set account_id = ${q(p.account.id)} where bill_line_id = ${q(p.line)};`]), "commit;"].join("\n");
await query(sql);
const [{ n }] = await query(`select count(*)::int n from bill_lines where id in (${plan.map((p) => q(p.line)).join(",")}) and account_id is not null and premises_id is not null`);
console.log(JSON.stringify({ ok: true, mode: "applied", ...out, readBackPlaced: n }, null, 1));
