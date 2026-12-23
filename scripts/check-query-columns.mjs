// Does every column the app NAMES in a Supabase query still exist in the database?
//
//   node scripts/check-query-columns.mjs                    # src/ against dev (the default environment)
//   node scripts/check-query-columns.mjs --env production   # src/ against production: READ-ONLY, one catalogue read
//   node scripts/check-query-columns.mjs --verbose          # also list what it could not read
//
// Why it exists (docs/decisions/2026-12-23-string-column-lists-are-unchecked.md): a column list is a
// STRING (`.select("id, name, colour_th")`). TypeScript does not look inside it, lint does not, the build
// does not, and no unit test reads a database. Migration 0600 dropped residents.colour_th while two pages
// still named it; every gate was green and both pages failed on the first read (CR-47). This script is the
// reading the gates cannot take: it parses src/ with the TypeScript compiler, and for every
// `.from("<table>")` chain it checks, against information_schema.columns of the target database,
//   - each column in `.select("...")` (a literal, or a const string in the same file or imported by name),
//   - the first argument of the filter and order calls (`.eq`, `.neq`, `.in`, `.is`, `.gt`…, `.order`, …),
//   - the keys of an object literal handed to `.insert`, `.update` or `.upsert`.
//
// What it CANNOT see, so a clean run is not a proof: a column list built at run time (it counts these and
// lists them under --verbose), a table name that is not a string literal, `.rpc()` arguments and what a
// function returns, `.or("…")` filter strings, columns of an embedded relation reached through a foreign-key
// hint it cannot resolve to a table, and raw SQL in scripts/ and worker/. It reads a database, so it is not
// one of the four gates and is not in CI: run it after applying a migration that drops or renames anything,
// and against production in the release pre-flight once production's migrations are applied.
//
// Exit 0 when every column it could read exists; 1 when one does not; 2 on a usage or connection fault.
// It writes nothing anywhere.

import { scanQueryColumns } from "./lib/query-columns.mjs";
import { exitWith } from "./lib/exit.mjs";
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";

const { name: envName, rest } = parseEnvArg(process.argv.slice(2));
const verbose = rest.includes("--verbose");
const root = process.cwd();

const env = loadEnv(envName);
const token = env.SUPABASE_ACCESS_TOKEN;
if (!env.NEXT_PUBLIC_SUPABASE_URL || !token) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_ACCESS_TOKEN are required.");
  process.exit(2);
}
const ref = projectRef(env);

async function catalogue() {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      query: "select table_name, column_name from information_schema.columns where table_schema = 'public' order by 1, 2",
    }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`project ${ref}: ${res.status} ${text.slice(0, 200)}`);
  const map = new Map();
  for (const r of JSON.parse(text)) {
    if (!map.has(r.table_name)) map.set(r.table_name, new Set());
    map.get(r.table_name).add(r.column_name);
  }
  return map;
}

const tables = await catalogue();
const { uses, unread, lists } = scanQueryColumns(root);

const problems = [];
let checked = 0;
for (const u of uses) {
  const cols = tables.get(u.table);
  if (!cols) {
    // a storage bucket (`supabase.storage.from("bucket")`), another schema, or an embedded foreign-key hint
    unread.push(`${u.where}: "${u.table}" is not a table or view in public (${u.embedded ? "an embedded foreign-key hint" : "a storage bucket or another schema"}); ${u.column} not checked`);
    continue;
  }
  checked++;
  if (!cols.has(u.column)) problems.push(`${u.where}: ${u.table}.${u.column} does not exist (${u.kind})`);
}

console.log(`Query columns, src/ against ${ref} (${envName}): ${lists} select lists and ${checked} column names read; ${unread.length} could not be read.`);
if (verbose) for (const u of unread) console.log(`  not read: ${u}`);
if (problems.length) {
  console.log(`\nNOT CLEAN: ${problems.length} column${problems.length === 1 ? "" : "s"} named in src/ that the database does not have:`);
  for (const p of problems) console.log(`  ${p}`);
  await exitWith(1);
}
console.log("Every column it could read exists. Not read: run-time lists, rpc results, .or() strings (see the header).");
await exitWith(0);
