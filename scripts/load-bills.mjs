// exit-ok: stop() exits only before any request is open
// Load the converted spreadsheet as bills: category, supplier, amount, the date with its precision, the VAT the receipt states, and the
// "no name on the receipt" flag (#blimp, #bedit). The row checks are Bills -> Import's own; this adds what its template has no column for.
//   node scripts/load-bills.mjs <import.csv> --suppliers <map.csv> --added-by <user id> [--env production] [--apply]
// Without --apply it reads the database and prints what it WOULD write; nothing is written. With --apply it creates the bill accounts the
// file names (the import has never been able to) and then the bills, each in one transaction.
// Reads <import.csv>.no-name.csv and <import.csv>.vat.csv beside the file (the converter writes both) and REFUSES to run without them or
// when their row counts do not match the file: a load without them would join "the receipt has no name" to "nobody has looked yet".
// Suppliers and branches must already exist (scripts/load-suppliers.mjs). It refuses a shelter that already holds bills unless
// --allow-existing, because a second run would add every bill again. Prints counts only: no supplier, amount or description.
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { appEnvForSupabaseUrl } from "../src/lib/app-env.ts";
import { scriptShelterId } from "./lib/shelter-env.mjs";
import { readPairs } from "./lib/supplier-load.mjs";
import { readSidecar, planAccounts, billInserts } from "./lib/bills-load.mjs";
(await import("node:module")).register("./test-support/resolve-hooks.mjs", import.meta.url);
const { parseBillImport } = await import("../src/lib/bills/import.ts");
const { parseCsv } = await import("../src/lib/csv-read.ts");
const { decodeUtf8Csv } = await import("../src/lib/csv-read.ts");
const { accountLabel } = await import("../src/lib/bills/import.ts");
const { accountSupplierText } = await import("../src/lib/suppliers/locations.ts");

const LIVE_REF = "dbkodyyxxhtygxcxmfcu";
const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const apply = argv.includes("--apply");
const allowExisting = argv.includes("--allow-existing");
const flag = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : undefined);
const file = argv.find((a, i) => !a.startsWith("--") && !argv[i - 1]?.startsWith("--"));
function stop(message, code = 2) {
  console.log(JSON.stringify({ ok: false, error: message }, null, 2));
  process.exit(code);
}
if (!file || !flag("--suppliers") || !flag("--added-by")) stop("usage: node scripts/load-bills.mjs <import.csv> --suppliers <map.csv> --added-by <user id> [--env production] [--apply] [--allow-existing]");
if (envName === "uat") stop("There is no UAT database yet.");
const live = envName === "production";
const env = loadEnv(envName);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const right = live ? Boolean(url) && appEnvForSupabaseUrl(url) === "production" && refOf(env) === LIVE_REF : Boolean(url) && appEnvForSupabaseUrl(url) === "dev";
if (!right) stop(`NEXT_PUBLIC_SUPABASE_URL (${url ?? "not set"}) is not the ${live ? "live" : "test"} database.`);
if (!env.SUPABASE_ACCESS_TOKEN) stop("SUPABASE_ACCESS_TOKEN is required.");
const addedBy = flag("--added-by");
if (!/^[0-9a-f-]{36}$/i.test(addedBy)) stop("--added-by must be a user id (uuid).");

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
if (!shelter) stop("no shelter id for this environment (DEV_SHELTER_ID / SHELTER_ID).");
const inShelter = `select set_config('request.headers', json_build_object('x-shelter-id', ${q(shelter)})::text, true);`;
const S = `shelter_id = ${q(shelter)}`;

// ---- the file and its two sidecars ----
const bytes = readFileSync(file);
const rows = parseCsv(decodeUtf8Csv(bytes).text).rows;
const body = rows.length - 1;
let noName, vat;
try {
  noName = readSidecar(readFileSync(file + ".no-name.csv", "utf8"), "no_name_on_receipt", body);
  vat = readSidecar(readFileSync(file + ".vat.csv", "utf8"), "vat_amount", body);
} catch (e) {
  stop(String(e.message ?? e));
}
const pairs = readPairs(readFileSync(flag("--suppliers"), "utf8"));
if (pairs.length === 0) stop("the supplier map has no filled rows (0 pairs): this is the unfilled template, or the wrong file.");
const h = rows[0];
const wanted = [...new Set(rows.slice(1).map((r) => r[h.indexOf("account")]).filter(Boolean))];

// ---- the database as it is ----
const [kinds, places, suppliers, locations, accountsRaw, [{ n: existing }], users] = await Promise.all([
  query(`select id, key, label, parent_id, sort, archived_at from bill_kinds where ${S}`),
  query(`select id, name, archived_at from premises where ${S}`),
  query(`select id, name from suppliers where ${S}`),
  query(`select id, supplier_id, name, branch_code, suburb from supplier_locations where ${S}`),
  query(`select a.id, a.supplier, a.account_ref, a.premises_id, a.archived_at, l.name as l_name, l.branch_code as l_code, l.suburb as l_suburb, s.name as s_name from bill_accounts a left join supplier_locations l on l.id = a.supplier_location_id left join suppliers s on s.id = l.supplier_id where a.${S}`),
  query(`select (select count(*) from general_bills where ${S}) + (select count(*) from utility_bills where ${S}) as n`),
  query(`select id from auth.users where id = ${q(addedBy)}`),
]);
if (users.length === 0) stop("--added-by is not a user in this database.");
const existingAccounts = accountsRaw.filter((a) => !a.archived_at).map((a) => ({
  id: a.id,
  premisesId: a.premises_id,
  label: accountLabel(accountSupplierText(a.supplier, a.s_name ? { name: a.l_name, branch_code: a.l_code, suburb: a.l_suburb, supplier: { name: a.s_name } } : null), a.account_ref),
}));
const plan = planAccounts(pairs, wanted, { suppliers, locations, accounts: existingAccounts });

// The catalogue the importer would see once the planned accounts exist (their ids are placeholders until --apply creates them).
const planned = plan.create.map((c) => ({ id: "new:" + c.label, label: c.label, premisesId: null, aliases: [] }));
const cat = {
  kinds: kinds.map((k) => ({ id: k.id, key: k.key, label: k.label, parentId: k.parent_id, sort: k.sort, archived: k.archived_at != null })),
  places: places.filter((p) => !p.archived_at).map((p) => ({ id: p.id, name: p.name })),
  accounts: [...existingAccounts.map((a) => ({ ...a, aliases: [] })), ...planned],
  photos: [],
  mayFile: () => true,
};
const r = parseBillImport(bytes, cat);
if (!r.ok) stop("FILE REFUSED: " + JSON.stringify(r.fault));
const by = {};
for (const x of r.rejects) by[x.code] = (by[x.code] ?? 0) + 1;
const counts = {
  rows: r.total,
  wouldWrite: r.good.length,
  rejected: r.rejects.length,
  rejectsByReason: by,
  accountsToCreate: plan.create.length,
  accountsWithoutAPairInTheMap: plan.missing.label.length,
  accountsWhoseSupplierIsNotLoaded: plan.missing.supplier.length,
  accountsWhoseBranchIsNotLoaded: plan.missing.location.length,
  withVat: r.good.filter((g) => vat.get(g.line)).length,
  flaggedNoName: r.good.filter((g) => g.route === "general" && !g.accountId && noName.get(g.line) === "true").length,
  billsAlreadyInThisShelter: Number(existing),
};
const blocked = plan.missing.label.length + plan.missing.supplier.length + plan.missing.location.length > 0;
if (apply) {
  if (blocked) stop("not applying: some accounts the file names cannot be created. " + JSON.stringify(counts));
  if (Number(existing) > 0 && !allowExisting) stop(`not applying: this shelter already holds ${existing} bills, and a second run would add every one again (--allow-existing to override).`);
  const ids = new Map();
  if (plan.create.length) {
    const made = plan.create.map((c) => ({ ...c, id: randomUUID() }));
    await query([
      "begin;", inShelter,
      ...made.map((c) => `insert into bill_accounts (id, supplier, supplier_location_id) values (${q(c.id)}, ${q(c.supplier)}, ${c.supplierLocationId ? q(c.supplierLocationId) : "null"});`),
      "commit;",
    ].join("\n"));
    for (const c of made) ids.set("new:" + c.label, c.id);
  }
  const inserts = billInserts(r.good, { noName, vat, accountIds: ids, addedBy });
  await query(["begin;", inShelter, ...inserts, "commit;"].join("\n"));
}
console.log(JSON.stringify({ ok: true, mode: apply ? "applied" : "dry-run (nothing written)", env: envName ?? "test", ...counts }, null, 2));
process.exit(0);
