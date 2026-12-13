#!/usr/bin/env node
// READ-ONLY. Does every Drive id stored in the database still resolve? (#drvid)
//
//   node scripts/check-drive-ids.mjs --env dev                        # every shelter
//   node scripts/check-drive-ids.mjs --env production --shelter <key> # one shelter
//
// --env is REQUIRED (dev | uat | production; "test" means dev). It WRITES NOTHING: the database is read with
// read_only, and the only Drive calls are metadata GETs, batched.
//
// Each shelter's ids are asked with THAT SHELTER'S stored Google account, chosen by the app's own functions as
// drive-sharing.mjs does, never the .env account unless the shelter uses it. platform_content's ids are asked with
// the platform's own identity (BACKUP_GOOGLE_OAUTH_*).
//
// Every id lands in one of three groups: resolves, gone (404 or trashed), could not ask (no account, refused token,
// permission refusal, rate limit). Exits 1 only when something is gone; 2 when the run could not start.
// docs/decisions/2026-12-13-drive-id-check.md
import { loadEnv, projectRef } from "./lib/env.mjs";
import { bail, runMain } from "./lib/exit.mjs";
import { checkEnvironment } from "./lib/drive-move-guards.mjs";
import { askAll, batchBody, parseBatch, summarise, DRIVE_ID_COLUMN } from "./lib/drive-id-check.mjs";

/** Tables whose ids are the platform's own files, not a shelter's (#pdsit). */
const PLATFORM = "platform";

function stop(message) {
  console.error(`${message} Nothing was checked.`);
  bail(2);
}

async function main() {
  const argv = process.argv.slice(2);
  const arg = (n) => (argv.includes(n) ? (argv[argv.indexOf(n) + 1] ?? "") : undefined);
  const asked = arg("--env");
  const envName = asked === "dev" ? "test" : asked;
  if (!["test", "uat", "production"].includes(envName)) stop("--env dev|uat|production is required (no default).");
  const only = arg("--shelter");
  if (only === "") stop("--shelter needs a shelter key.");

  const env = loadEnv(envName);
  for (const k of [
    "DRIVE_CREDENTIALS_KEY", "GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET", "GOOGLE_OAUTH_REFRESH_TOKEN",
    "BACKUP_GOOGLE_OAUTH_CLIENT_ID", "BACKUP_GOOGLE_OAUTH_CLIENT_SECRET", "BACKUP_GOOGLE_OAUTH_REFRESH_TOKEN",
  ]) if (env[k]) process.env[k] = env[k];

  const { appEnvForSupabaseUrl } = await import("../src/lib/app-env.ts");
  const ref = projectRef(env);
  const envError = checkEnvironment(envName, appEnvForSupabaseUrl(env.NEXT_PUBLIC_SUPABASE_URL ?? ""), ref);
  if (envError) stop(envError);

  const query = async (sql) => {
    const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ read_only: true, query: sql }),
    });
    if (!r.ok) stop(`Database read failed (HTTP ${r.status}).`);
    return r.json();
  };

  // The app's TypeScript imports without extensions; the repo's own resolve hook lets a script load it.
  (await import("node:module")).register("./test-support/resolve-hooks.mjs", import.meta.url);
  const { decideCredentials, fromPlatform } = await import("../src/lib/google/shelter-drive-decide.ts");

  const shelters = await query(
    `select s.id, s.key, s.uses_environment_google, c.shelter_id as cred, c.oauth_client_id, c.oauth_client_secret_enc, c.refresh_token_enc, c.staged
       from public.shelters s left join public.shelter_drive_credentials c on c.shelter_id = s.id`,
  );
  const chosen = only === undefined ? undefined : shelters.find((s) => s.key === only);
  if (only !== undefined && !chosen) stop(`No shelter keyed "${only}" on ${envName}.`);

  const columns = await query(
    `select c.table_name t, c.column_name c,
            exists(select 1 from information_schema.columns s where s.table_schema='public' and s.table_name=c.table_name and s.column_name='shelter_id') has_shelter,
            exists(select 1 from information_schema.columns s where s.table_schema='public' and s.table_name=c.table_name and s.column_name='id') has_id
       from information_schema.columns c
       join information_schema.tables x using (table_schema, table_name)
      where c.table_schema='public' and x.table_type='BASE TABLE' and c.data_type='text' and c.column_name ~ '${DRIVE_ID_COLUMN}'
      order by 1,2`,
  );
  if (!columns.length) stop("Found no Drive id column at all, which cannot be right.");

  console.log(`Environment: ${envName}, project ${ref}. ${only ? `Shelter "${only}"` : "Every shelter"}, ${columns.length} Drive id columns. READ-ONLY.`);

  const rows = [];
  for (const { t, c, has_shelter, has_id } of columns) {
    // Whose account: the row's shelter; a shelters row is its own; platform_content is the platform's.
    const owner = t === "platform_content" ? `'${PLATFORM}'` : t === "shelters" ? "x.id::text" : has_shelter ? "x.shelter_id::text" : "null";
    // --shelter leaves out the platform's files: they belong to no shelter.
    if (chosen && (owner === "null" || t === "platform_content")) continue;
    const filter = chosen ? ` and ${owner} = '${chosen.id}'` : "";
    const found = await query(
      `select ${has_id ? "x.id::text" : "null"} row_id, ${owner} owner, x."${c}" v from public."${t}" x where coalesce(x."${c}", '') <> ''${filter}`,
    );
    for (const f of found) rows.push({ table: t, column: c, rowId: f.row_id, owner: f.owner, driveId: f.v });
  }

  // One account at a time; ids are asked once per account however many rows name them.
  const accounts = new Map(); // cacheKey -> { creds, ids }
  const nameOf = new Map(shelters.map((s) => [s.id, s.key]));
  for (const owner of new Set(rows.map((r) => r.owner))) {
    let creds;
    let why;
    try {
      if (owner === PLATFORM) creds = fromPlatform();
      else {
        const s = shelters.find((x) => x.id === owner);
        if (!s) throw new Error("the row names no shelter");
        creds = await decideCredentials(s.cred ? { ...s, shelter_id: s.id } : null, s.uses_environment_google);
      }
    } catch (e) {
      why = e.message;
    }
    for (const r of rows.filter((x) => x.owner === owner)) {
      r.shelter = owner === PLATFORM ? "(platform)" : (nameOf.get(owner) ?? "(no shelter)");
      if (!creds) Object.assign(r, { group: "unasked", why });
      else {
        r.account = creds.cacheKey;
        if (!accounts.has(creds.cacheKey)) accounts.set(creds.cacheKey, { creds, ids: new Set() });
        accounts.get(creds.cacheKey).ids.add(r.driveId);
      }
    }
  }

  for (const [key, { creds, ids }] of accounts) {
    const answers = await askAccount(creds, [...ids]);
    for (const r of rows.filter((x) => x.account === key)) Object.assign(r, answers.get(r.driveId));
  }

  report(rows);
  return summarise(rows).exitCode;
}

async function askAccount(creds, ids) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: creds.clientId, client_secret: creds.clientSecret, refresh_token: creds.refreshToken, grant_type: "refresh_token" }),
  }).catch((e) => ({ json: async () => ({ error: e.message }) }));
  const token = await res.json().catch(() => ({}));
  if (!token.access_token) {
    return new Map(ids.map((id) => [id, { group: "unasked", why: `token refresh failed: ${token.error ?? res.status}` }]));
  }
  return askAll(ids, async (batch) => {
    const boundary = "drive-id-check";
    const r = await fetch("https://www.googleapis.com/batch/drive/v3", {
      method: "POST",
      headers: { Authorization: `Bearer ${token.access_token}`, "Content-Type": `multipart/mixed; boundary=${boundary}` },
      body: batchBody(batch, boundary),
    });
    const text = await r.text();
    // A refusal of the whole batch is every id's answer.
    if (!r.ok) return new Map(batch.map((id) => [id, { status: r.status === 404 ? 502 : r.status }]));
    return parseBatch(text, r.headers.get("content-type"), batch);
  });
}

function report(rows) {
  const { columns, gone, unasked } = summarise(rows);
  console.log("\ntable.column | resolves | gone | could not ask");
  for (const [name, n] of columns) console.log(`  ${name} | ${n.resolves} | ${n.gone} | ${n.unasked}`);
  console.log(`  TOTAL | ${rows.length - gone.length - unasked.length} | ${gone.length} | ${unasked.length}`);

  if (gone.length) {
    console.log("\nGONE (table.column, row, shelter, why, Drive id)");
    for (const r of gone) console.log(`  ${r.table}.${r.column}  row ${r.rowId ?? "(no id column)"}  ${r.shelter}  ${r.why}  ${r.driveId}`);
  }
  if (unasked.length) {
    console.log("\nCOULD NOT ASK (not known to be gone, and not known to be fine)");
    const why = new Map();
    for (const r of unasked) why.set(`${r.shelter}: ${r.why}`, (why.get(`${r.shelter}: ${r.why}`) ?? 0) + 1);
    for (const [k, n] of why) console.log(`  ${n} ids  ${k}`);
  }
  console.log(
    gone.length
      ? `\n${gone.length} stored id(s) no longer resolve.`
      : unasked.length
        ? `\nNothing was found gone, but ${unasked.length} id(s) could not be asked, so this is NOT a clean result.`
        : "\nEvery stored Drive id resolves.",
  );
}

await runMain(main);
