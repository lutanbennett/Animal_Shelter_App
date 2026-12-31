#!/usr/bin/env node
// exit-ok: every process.exit precedes the first network call
// Take the platform's own files (the icon library, the product site's pictures) out of a SHELTER's Drive tree (#drtre t8).
//
//   node scripts/remove-platform-copies.mjs --env production --shelter lanna
//       DRY RUN (the default): reads both Drives and the database, lists every file, whether it would go and why.
//   ... --apply --confirm <the count the dry run printed>
//       moves those files to Drive's BIN (recoverable for 30 days; nothing is ever permanently deleted).
//
// A file any database row points at is never moved. The rules are planRemovals() in scripts/lib/drive-tidy.mjs.
// The shelter's side is read with the account and root the APP serves (the database), not the env file's; the platform's side
// with the platform identity (BACKUP_GOOGLE_OAUTH_*) and PLATFORM_DRIVE_FOLDER_ID, and it is only ever read.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { build } from "esbuild";
import { ledgerFor } from "./lib/storage-ledger.mjs";
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { exitWith } from "./lib/exit.mjs";
import { ICONS_FOLDER, PRODUCT_FOLDER, planRemovals } from "./lib/drive-tidy.mjs";

const { name: envName, rest: args } = parseEnvArg(process.argv.slice(2));
const value = (n) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : undefined; };
const apply = args.includes("--apply");
const shelterKey = value("--shelter");
const stop = (m) => { console.error(m); process.exit(2); };
if (!shelterKey) stop("Usage: --shelter <shelters.key> [--apply --confirm <count>]");

const env = loadEnv(envName);
const wrong = wrongDatabase(envName, env.NEXT_PUBLIC_SUPABASE_URL);
if (wrong) stop(`Refusing: ${wrong}`);
for (const k of ["SUPABASE_ACCESS_TOKEN", "PLATFORM_DRIVE_FOLDER_ID", "BACKUP_GOOGLE_OAUTH_CLIENT_ID", "BACKUP_GOOGLE_OAUTH_CLIENT_SECRET", "BACKUP_GOOGLE_OAUTH_REFRESH_TOKEN"]) {
  if (!env[k]) stop(`${k} is not set for --env ${envName}.`);
}

const API = "https://www.googleapis.com/drive/v3";
const FOLDER = "application/vnd.google-apps.folder";
const lit = (v) => `'${String(v).replace(/'/g, "''")}'`;

async function query(statement) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: statement, read_only: true }),
  });
  if (!res.ok) throw new Error(`Database read failed (HTTP ${res.status}).`);
  return res.json();
}

async function driveAs(creds) {
  const tok = await (
    await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: creds.clientId, client_secret: creds.clientSecret, refresh_token: creds.refreshToken, grant_type: "refresh_token" }),
    })
  ).json();
  if (!tok.access_token) throw new Error(`Google token refresh failed: ${tok.error ?? "?"}`);
  return async (path, init = {}) => {
    const res = await fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${tok.access_token}`, "Content-Type": "application/json" } });
    if (!res.ok) throw new Error(`Drive ${res.status} on ${init.method ?? "GET"} ${path.split("?")[0]}`);
    return res.json();
  };
}

async function children(drive, id) {
  const out = [];
  let page = "";
  do {
    const q = encodeURIComponent(`'${id}' in parents and trashed=false`);
    const j = await drive(`/files?q=${q}&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true&fields=nextPageToken,files(id,name,mimeType)${page}`);
    out.push(...j.files);
    page = j.nextPageToken ? `&pageToken=${encodeURIComponent(j.nextPageToken)}` : "";
  } while (page);
  return out;
}

/** Every file under the root's two platform folders, as { id, path, folderPathIds }. */
async function platformFiles(drive, rootId) {
  const files = [];
  const walk = async (id, path, ids) => {
    for (const c of await children(drive, id)) {
      if (c.mimeType === FOLDER) await walk(c.id, `${path}/${c.name}`, [...ids, c.id]);
      else files.push({ id: c.id, path: `${path}/${c.name}`, folderPathIds: ids });
    }
  };
  for (const top of await children(drive, rootId)) {
    if (top.mimeType === FOLDER && (top.name === ICONS_FOLDER || top.name === PRODUCT_FOLDER)) await walk(top.id, top.name, [top.id]);
  }
  return files;
}

/** The icon paths sync-home-icons.mjs draws today. */
async function catalogue() {
  const root = process.cwd();
  mkdirSync(join(root, "node_modules/.cache"), { recursive: true });
  const outfile = join(root, "node_modules/.cache/home-icons-tidy.cjs");
  await build({
    entryPoints: [join(root, "src/lib/home-icons/script-entry.ts")],
    bundle: true, platform: "node", format: "cjs", outfile, alias: { "@": join(root, "src") },
    external: ["react", "react-dom", "react-dom/server"], logLevel: "error",
  });
  const { catalogueEn, iconFileStem } = createRequire(import.meta.url)(outfile);
  const out = new Set();
  for (const card of catalogueEn())
    for (const folder of ["With name", "Icon only"])
      for (const style of ["dark", "light"])
        for (const size of [180, 1024]) out.add(`${ICONS_FOLDER}/${folder}/${iconFileStem(card.label)} ${style} ${size}.png`);
  return out;
}

/** The account and root the app serves for this shelter (the same decision as drive-sharing.mjs, #dvtwo). */
async function shelterDrive() {
  for (const k of ["DRIVE_CREDENTIALS_KEY", "GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET", "GOOGLE_OAUTH_REFRESH_TOKEN"]) if (env[k]) process.env[k] = env[k];
  (await import("node:module")).register("./test-support/resolve-hooks.mjs", import.meta.url);
  const { decideCredentials, decideRootFolder } = await import("../src/lib/google/shelter-drive-decide.ts");
  const row = (
    await query(`select s.id, s.drive_root_folder_id, s.uses_environment_google, c.oauth_client_id, c.oauth_client_secret_enc, c.refresh_token_enc, c.staged
      from public.shelters s left join public.shelter_drive_credentials c on c.shelter_id = s.id where s.key = ${lit(shelterKey)}`)
  )[0];
  if (!row) throw new Error(`No shelter keyed "${shelterKey}" on ${envName}.`);
  const stored = !!row.oauth_client_id || !!row.refresh_token_enc;
  if (stored && !env.DRIVE_CREDENTIALS_KEY) throw new Error("DRIVE_CREDENTIALS_KEY is not set, so the shelter's account cannot be decrypted.");
  const creds = await decideCredentials(
    stored ? { shelter_id: row.id, oauth_client_id: row.oauth_client_id, oauth_client_secret_enc: row.oauth_client_secret_enc, refresh_token_enc: row.refresh_token_enc, staged: row.staged } : null,
    row.uses_environment_google,
  );
  const root = decideRootFolder(row.drive_root_folder_id, row.uses_environment_google, env.GOOGLE_DRIVE_ROOT_FOLDER_ID ?? null);
  if (!root) throw new Error(`No Drive root folder for "${shelterKey}".`);
  return { drive: await driveAs(creds), root };
}

/** Every Drive id any row of any table holds. */
async function referencedIds() {
  const cols = await query(
    `select c.table_name t, c.column_name c from information_schema.columns c
     join information_schema.tables x on x.table_schema = c.table_schema and x.table_name = c.table_name and x.table_type = 'BASE TABLE'
     where c.table_schema = 'public' and (c.column_name like '%drive%file_id' or c.column_name like '%drive_folder_id' or c.column_name in ('file_drive_id', 'drive_root_folder_id'))`,
  );
  if (!cols.some((c) => c.t === "attachments") || !cols.some((c) => c.t === "platform_content")) throw new Error("The list of Drive id columns looks wrong. Nothing was changed.");
  const rows = await query(cols.map((c) => `select "${c.c}"::text as id from public."${c.t}" where "${c.c}" is not null`).join(" union "));
  return { ids: new Set(rows.map((r) => r.id)), columns: cols.length };
}

async function main() {
  const shelter = await shelterDrive();
  const platform = await driveAs({ clientId: env.BACKUP_GOOGLE_OAUTH_CLIENT_ID, clientSecret: env.BACKUP_GOOGLE_OAUTH_CLIENT_SECRET, refreshToken: env.BACKUP_GOOGLE_OAUTH_REFRESH_TOKEN });
  if (shelter.root === env.PLATFORM_DRIVE_FOLDER_ID) throw new Error("The shelter's root IS the platform folder. Refusing.");

  const mine = await platformFiles(shelter.drive, shelter.root);
  const theirs = new Set((await platformFiles(platform, env.PLATFORM_DRIVE_FOLDER_ID)).map((f) => f.path));
  const refs = await referencedIds();
  const plan = planRemovals(mine, theirs, await catalogue(), refs.ids);
  const going = plan.filter((p) => p.remove);

  console.log(`${apply ? "APPLY" : "DRY RUN"} on ${envName}, shelter ${shelterKey}: ${mine.length} file(s) in "${ICONS_FOLDER}" and "${PRODUCT_FOLDER}"; ${theirs.size} in the platform folder; ${refs.ids.size} ids referenced from ${refs.columns} columns.`);
  for (const p of plan) console.log(`  ${p.remove ? "BIN " : "KEEP"}  ${p.file.path}  - ${p.why}`);
  console.log(`\n${going.length} to the bin, ${plan.length - going.length} kept.`);

  if (!apply) {
    if (going.length) console.log(`To do it:\n  node scripts/remove-platform-copies.mjs --env ${envName} --shelter ${shelterKey} --apply --confirm ${going.length}`);
    return 0;
  }
  if (value("--confirm") !== String(going.length)) throw new Error(`--apply needs --confirm ${going.length}. Nothing was moved.`);
  const ledger = ledgerFor(env, null);
  let done = 0;
  for (const p of going) {
    await shelter.drive(`/files/${p.file.id}?supportsAllDrives=true`, { method: "PATCH", body: JSON.stringify({ trashed: true }) });
    await ledger.forget(p.file.id);
    if (++done % 50 === 0) console.log(`  ${done} moved to the bin`);
  }
  console.log(`Done: ${done} file(s) moved to Drive's bin. The emptied folders are left in place.`);
  return 0;
}

main().then(
  (code) => exitWith(code),
  (e) => { console.error(`FAIL: ${e.message}`); return exitWith(1); },
);
