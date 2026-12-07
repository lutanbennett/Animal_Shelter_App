// The shelter export's two ways of running SQL (#xptok, docs/decisions/2026-12-07-export-project-scoped-route.md).
//
// DIRECT (SUPABASE_DB_URL set): psql against that one project's database. This is what the Pi uses: the credential reaches one
// project, and the account-wide Management API token stays off the Pi. Otherwise the Management API, as before.
// Both return the same thing: an array of row objects parsed from JSON.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

export const NO_ROUTE =
  "No way to reach the database. Set SUPABASE_DB_URL (the session-pooler connection string with the password: one project only, what the Pi uses) or SUPABASE_ACCESS_TOKEN (the Management API).";

/** "direct" | "api" | null. */
export const exportRoute = (env) => (env.SUPABASE_DB_URL ? "direct" : env.SUPABASE_ACCESS_TOKEN ? "api" : null);

/**
 * The connection string without its password, and the password apart (so it is never on a command line).
 * Refuses a string for another project than `ref`: .env.deploy.<env> is layered over .env.local and the shell, so a stray
 * SUPABASE_DB_URL would otherwise export one environment's rows under another's name. The message never repeats the string.
 */
export function directConnection(dbUrl, ref) {
  let u;
  try { u = new URL(dbUrl); } catch { return { error: "SUPABASE_DB_URL is not a connection string." }; }
  const user = decodeURIComponent(u.username);
  if (user !== `postgres.${ref}` && u.hostname !== `db.${ref}.supabase.co`) {
    return { error: `SUPABASE_DB_URL is not for project ${ref}, which this environment points at. Nothing read.` };
  }
  const password = decodeURIComponent(u.password);
  u.password = "";
  return { dbUrl: u.toString(), password };
}

/** What psql is fed for one query: a read comes back as ONE JSON array, as the Management API gives it. */
export function psqlScript(query) {
  // UTC so to_jsonb writes timestamps as the Management API does, whatever the connection's default is.
  const set = "set timezone = 'UTC';\n";
  return /^\s*insert\b/i.test(query) ? `${set}${query};\n` : `${set}select coalesce(json_agg(x), '[]'::json) from (\n${query}\n) x;\n`;
}

/** psql from PG_BIN, then the Windows install folders (newest first), then PATH. */
export function findPsql() {
  const exe = process.platform === "win32" ? "psql.exe" : "psql";
  const candidates = process.env.PG_BIN ? [join(process.env.PG_BIN, exe)] : [];
  const roots = ["C:\\Program Files\\PostgreSQL"];
  if (process.env.LOCALAPPDATA) roots.push(join(process.env.LOCALAPPDATA, "Programs", "PostgreSQL"));
  for (const root of roots.filter(existsSync)) for (const v of readdirSync(root).sort((a, b) => Number(b) - Number(a))) candidates.push(join(root, v, "bin", exe));
  candidates.push(exe);
  return candidates.find((c) => spawnSync(c, ["--version"]).status === 0) ?? null;
}

/** `query -> rows` over psql. Throws with psql's own message. A read is retried when the connection fails (psql exit 2). */
export function directSql({ psql, dbUrl, password }) {
  const env = { ...process.env, PGPASSWORD: password, PGCLIENTENCODING: "UTF8", PGSSLMODE: process.env.PGSSLMODE ?? "require", PGCONNECT_TIMEOUT: "30" };
  return async (query) => {
    const insert = /^\s*insert\b/i.test(query);
    for (let attempt = 1; ; attempt++) {
      const r = spawnSync(psql, ["-d", dbUrl, "-X", "-q", "-t", "-A", "-w", "-v", "ON_ERROR_STOP=1"], { input: psqlScript(query), env, encoding: "utf8", maxBuffer: 512 * 1024 ** 2 });
      if (r.status === 0) return insert ? [] : JSON.parse(r.stdout);
      if (r.status !== 2 || insert || attempt >= 5) throw new Error(`Database query failed: ${(r.stderr || r.error?.message || `psql exited ${r.status}`).trim().slice(0, 400)}`);
      await new Promise((done) => setTimeout(done, 1000 * attempt));
    }
  };
}
