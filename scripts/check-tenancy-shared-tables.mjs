// Fails when a public base table has no shelter_id and is not recorded in docs/tenancy-shared-tables-registry.json, or a record is stale.
// Reads the live catalogue through the Management API (like check-tenancy-catalogue.mjs), so it needs SUPABASE_ACCESS_TOKEN.
//   node scripts/check-tenancy-shared-tables.mjs [--env test|uat|production] [--judge-by-migrations]
// --judge-by-migrations (the production job): a missing recorded table whose migration is not in schema_migrations yet is
// "waiting for release", not STALE. Without it (dev) a missing table is always STALE.
import fs from "node:fs";
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { judge, creatorsFromSql } from "./lib/tenancy-shared-judge.mjs";

const { name } = parseEnvArg(process.argv.slice(2));
const env = loadEnv(name);
if (!env.SUPABASE_ACCESS_TOKEN) { console.error("SUPABASE_ACCESS_TOKEN is required. NOT CHECKED."); await exitWith(2); }
else {
const query = `select c.relname as name, exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'shelter_id' and not a.attisdropped) as scoped
  from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r','p') order by 1`;
const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, {
  method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query }),
});
const rows = await res.json();
if (!res.ok || !Array.isArray(rows) || !rows.length) { console.error(`catalogue read failed (HTTP ${res.status}). NOT CHECKED.`); await exitWith(2); }
else {
const reg = JSON.parse(fs.readFileSync("docs/tenancy-shared-tables-registry.json", "utf8")).tables;
const judgeByMigrations = process.argv.includes("--judge-by-migrations");
let creators = {}, applied = new Set();
if (judgeByMigrations) {
  const files = {};
  for (const f of fs.readdirSync("supabase/migrations")) if (f.endsWith(".sql")) files[f] = fs.readFileSync("supabase/migrations/" + f, "utf8");
  creators = creatorsFromSql(files);
  const r2 = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, {
    method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query: "select filename from schema_migrations" }),
  });
  const ar = await r2.json();
  if (!r2.ok || !Array.isArray(ar)) { console.error(`schema_migrations read failed (HTTP ${r2.status}). NOT CHECKED.`); await exitWith(2); }
  applied = new Set(ar.map((x) => x.filename));
}
const { unscoped, bad, waiting } = judge({ rows, reg, judgeByMigrations, creators, applied });
console.log(`${rows.length - unscoped.length} scoped, ${unscoped.length} unscoped, ${Object.keys(reg).length} recorded`);
waiting.forEach((w) => console.log(w));
bad.forEach((b) => console.log(b));
console.log(bad.length ? "NOT CLEAN" : "every unscoped table is recorded");
await exitWith(bad.length ? 1 : 0);
}
}
