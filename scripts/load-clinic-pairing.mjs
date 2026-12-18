// #orgcl switch: loads the answer "which supplier is each clinic?" into clinic_id_map, which migration
// 0564_clinics_switch_to_suppliers.sql requires before it will run.
//
//   node scripts/load-clinic-pairing.mjs [--env uat|production] [--dry-run]
//
// Reads the gitignored .local/orgcl-pairing.<env>.json (<env> is test, uat or production):
//   { "clinics": [
//       { "clinic": "<clinic name or id>", "supplier": "<supplier name or id>" | null,
//         "phone": "…", "map_url": "https://…", "address": "…" } ] }
// supplier null = a new organisation keeping the clinic's id. phone / map_url / address are the clinic's free-text
// contact line split by hand (optional). Organisation names belong ONLY in that file: the repo is public.
// Every clinic in the database must appear exactly once. Re-runnable: it replaces the whole table's rows.

import { readFileSync } from "node:fs";
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
import { exitWith, runMain } from "./lib/exit.mjs";

await runMain(async () => {
  const { name: environment } = parseEnvArg(process.argv.slice(2));
  const dryRun = process.argv.includes("--dry-run");
  const env = loadEnv(environment);
  const ref = projectRef(env);
  console.log(`Target: ${environment} (project ${ref})`);
  const file = `.local/orgcl-pairing.${environment}.json`;
  const entries = JSON.parse(readFileSync(file, "utf8")).clinics;

  const run = async (query) => {
    const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    const body = await r.json();
    if (!r.ok) throw new Error(body.message ?? `query failed (${r.status})`);
    return body;
  };
  const lit = (v) => (v == null || v === "" ? "null" : `'${String(v).replace(/'/g, "''")}'`);

  // Once 0564 has run, `clinics` is a view and there is nothing left to pair.
  const [kind] = await run(`select relkind from pg_class where oid = to_regclass('public.clinics')`);
  if (kind?.relkind !== "r") {
    console.log("Nothing to load: this database has already been switched (0564).");
    return exitWith(0);
  }
  const clinics = await run(`select id, name, shelter_id from public.clinics`);
  const suppliers = await run(`select id, name, shelter_id from public.suppliers`);
  const find = (rows, key, what) => {
    const found = rows.filter((x) => x.id === key || x.name.trim().toLowerCase() === String(key).trim().toLowerCase());
    if (found.length !== 1) throw new Error(`${what} "${key}" matches ${found.length} rows; use its id`);
    return found[0];
  };

  const rows = entries.map((e) => {
    const clinic = find(clinics, e.clinic, "clinic");
    const org = e.supplier == null ? null : find(suppliers.filter((s) => s.shelter_id === clinic.shelter_id), e.supplier, "supplier");
    return { clinic: clinic.id, org: org?.id ?? null, phone: e.phone, map: e.map_url, address: e.address };
  });
  const listed = new Set(rows.map((r) => r.clinic));
  const missing = clinics.filter((c) => !listed.has(c.id));
  if (listed.size !== rows.length) throw new Error("a clinic is listed twice");
  if (missing.length) throw new Error(`${missing.length} clinic(s) have no entry in ${file}: ${missing.map((c) => c.id).join(", ")}`);
  console.log(`${rows.length} clinic(s): ${rows.filter((r) => r.org).length} paired with a supplier, ${rows.filter((r) => !r.org).length} new.`);
  if (dryRun) return exitWith(0);

  const values = rows.map((r) => `(${lit(r.clinic)},${lit(r.org)},${lit(r.phone)},${lit(r.map)},${lit(r.address)})`).join(",");
  await run(`
    create table if not exists public.clinic_id_map (clinic_id uuid primary key, org_id uuid unique, phone text, map_url text, address text);
    alter table public.clinic_id_map enable row level security;
    revoke all on public.clinic_id_map from public, anon, authenticated;
    delete from public.clinic_id_map;
    ${rows.length ? `insert into public.clinic_id_map (clinic_id, org_id, phone, map_url, address) values ${values};` : ""}
  `);
  console.log("Loaded.");
  return exitWith(0);
});
