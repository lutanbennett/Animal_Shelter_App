// Shared by the trial sample seeder and the two trial wipes (#sndpt; docs/decisions/2026-11-29-trial-shelters-wipes.md).
//
// The guards every one of them runs, in this order, before anything is written:
//   1. the key is refused by NAME before an environment is even loaded: `lanna`, and anything not shaped `trial-<x>`;
//   2. exactly one shelter has that key, and it is flagged is_trial (the flag decides nothing about what a LOGIN may do;
//      it is how this operator tooling knows a sandpit from a real shelter);
//   3. every statement is scoped by that one shelter's id, read back from the database, never by a pattern.
// Rows are identified by their primary key, rendered as `row(pk...)::text`, the same form for every table, so a table
// whose key is not `id` (maintenance_assignees, write_requests, ...) is handled the same way. A table with no primary key
// stops the run and is named.
import { loadEnv, projectRef } from "./env.mjs";
import { KEEP_TABLES } from "./keep-and-clear.mjs";

export const PROTECTED_KEYS = ["lanna"];
export const TRIAL_KEY = /^trial-[a-z0-9]+(-[a-z0-9]+)*$/;

// Scoped tables neither wipe deletes as content, beyond the keep-and-clear line: the shelter's own wiring (its addresses and its
// Drive and calendar credentials; the reuse wipe clears the two credential rows as its own named step, 3b in trial-wipe.mjs), the registry itself, and two logs. audit_log is append-only by trigger (0121) and these
// scripts never switch that guard off; its rows stay and are counted in the report.
export const NEVER_WIPED = new Set([
  "shelter_hosts", "shelter_drive_credentials", "shelter_calendar_credentials",
  "trial_sample_rows", "audit_log", "retention_runs", "merch_exchange_rates",
]);

/** Refuse by name, before any environment is loaded. Returns an error string or null. */
export function refuseKey(key) {
  if (!key) return "Name exactly one shelter: --shelter trial-<n>.";
  if (PROTECTED_KEYS.includes(key)) return `REFUSED: "${key}" is the live shelter and is never touched by the trial tooling.`;
  if (!TRIAL_KEY.test(key)) return `REFUSED: "${key}" is not a trial shelter key (trial-<n>). The trial tooling touches nothing else.`;
  return null;
}

export const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;
export const ident = (s) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Error(`not a plain identifier: ${s}`);
  return `"${s}"`;
};

export function connect(envName) {
  const env = loadEnv(envName);
  const ref = projectRef(env);
  if (!env.SUPABASE_ACCESS_TOKEN) throw new Error("SUPABASE_ACCESS_TOKEN is not set.");
  const q = async (query, readOnly = true) => {
    const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query, read_only: readOnly }),
    });
    const t = await r.text();
    if (!r.ok) throw new Error(`${r.status}: ${t.slice(0, 600)}`);
    return JSON.parse(t);
  };
  return { env, ref, q };
}

/** The one shelter, by key, re-checked: exists once and is a trial. Returns { shelter } or { error }. */
export async function findTrialShelter(q, key) {
  const rows = await q(`select id, key, name, is_trial, trial_ends_at from public.shelters where key = ${lit(key)}`);
  if (rows.length !== 1) return { error: `No shelter with key "${key}" here.` };
  if (!rows[0].is_trial) return { error: `REFUSED: "${key}" is not flagged as a trial. Mark it a trial on the console first, or this is not a sandpit.` };
  return { shelter: rows[0] };
}

/**
 * The catalogue, read each run: every scoped table, its primary key, which side of the line it is on, and every foreign key.
 * kind: "content" (a wipe may delete it), "keep" (reference/physical/setup: kept and reported), "never" (NEVER_WIPED).
 */
export async function readCatalogue(q) {
  const tables = await q(`
    select c.relname as t,
           (select array_agg(a.attname::text order by k.ord) from pg_index i
              cross join unnest(i.indkey) with ordinality as k(attnum, ord)
              join pg_attribute a on a.attrelid = c.oid and a.attnum = k.attnum
             where i.indrelid = c.oid and i.indisprimary) as pk,
           exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'name' and not a.attisdropped) as has_name,
           exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'title' and not a.attisdropped) as has_title
      from pg_class c join pg_attribute s on s.attrelid = c.oid and s.attname = 'shelter_id' and not s.attisdropped
     where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' order by 1`);
  const fks = await q(`
    select k.conrelid::regclass::text as child, k.confrelid::regclass::text as parent, k.confdeltype::text as action,
           (select array_agg(a.attname::text order by x.o) from unnest(k.conkey) with ordinality x(n, o)
              join pg_attribute a on a.attrelid = k.conrelid and a.attnum = x.n) as ccols,
           (select array_agg(a.attname::text order by x.o) from unnest(k.confkey) with ordinality x(n, o)
              join pg_attribute a on a.attrelid = k.confrelid and a.attnum = x.n) as pcols
      from pg_constraint k
     where k.contype = 'f' and k.connamespace = 'public'::regnamespace
       and k.confrelid::regclass::text !~ '\\.' and k.conrelid::regclass::text !~ '\\.'`);
  const out = new Map();
  for (const r of tables) {
    const kind = NEVER_WIPED.has(r.t) ? "never" : KEEP_TABLES.has(r.t) ? "keep" : "content";
    out.set(r.t, { name: r.t, pk: r.pk, kind, label: r.has_name ? "name" : r.has_title ? "title" : null });
  }
  const noPk = [...out.values()].filter((t) => t.kind === "content" && !t.pk?.length).map((t) => t.name);
  return { tables: out, fks, noPk };
}

/** `(row(x."a", x."b"))::text` — one row's identity, the same shape the registry stores. */
export const keyExpr = (t, alias = "x") => `(row(${t.pk.map((c) => `${alias}.${ident(c)}`).join(", ")}))::text`;
