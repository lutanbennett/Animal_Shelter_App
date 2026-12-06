#!/usr/bin/env node
// See, remove and restore "anyone with the link" on one environment's Google Drive tree (#yy9fz).
//
//   node scripts/drive-sharing.mjs --env uat --shelter <key>   # REPORT only, on the tree the APP serves for that shelter (#dvtwo)
//   node scripts/drive-sharing.mjs --env uat --environment-account   # the old reading: the .env account (may be an abandoned copy)
//   node scripts/drive-sharing.mjs --env uat --remove   # delete every `anyone` permission
//   node scripts/drive-sharing.mjs --env uat --restore  # put `anyone: reader` back on every item
//
// --env is REQUIRED (test | uat | production); there is no default. Production accepts the REPORT
// only; --remove and --restore are refused outright, with no override (docs/decisions/2026-11-10-drive-unshare.md).
// test is the dev tree every running stream shares, so changing it also needs --shared-tree-ok.
//
// Walks the root recursively, pages through every folder, and handles FILES as well as FOLDERS: a
// folder losing `anyone` does not revoke a permission a file holds in its own right, so a folders-only
// strip would look clean while old files stayed readable. Folders, files and shortcuts are counted apart.
// Re-runnable: an item already without the permission is skipped, and a delete that 404s counts as done.
// Never prints a token, secret or refresh token.
import { loadEnv } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";

const argv = process.argv.slice(2);
const flag = (n) => argv.includes(n);
const ei = argv.indexOf("--env");
const envName = ei > -1 ? argv[ei + 1] : undefined;
if (!["test", "uat", "production"].includes(envName)) {
  console.error("--env test|uat|production is required (no default).");
  process.exit(2);
}
const REMOVE = flag("--remove");
const RESTORE = flag("--restore");
if (REMOVE && RESTORE) {
  console.error("Give --remove or --restore, not both.");
  process.exit(2);
}
const WRITE = REMOVE || RESTORE;
if (envName === "production" && WRITE) {
  console.error("Production is refused for --remove and --restore, with no override. Only the report is allowed there. Nothing was changed.");
  process.exit(2);
}
if (WRITE && envName === "test" && !flag("--shared-tree-ok")) {
  console.error("test is the dev tree every running stream shares. Add --shared-tree-ok to change it. Nothing was changed.");
  process.exit(2);
}

const env = loadEnv(envName);

// WHOSE TREE IS MEASURED (#dvtwo). The app reads each shelter's OWN Google account and root folder from the database
// (decideCredentials / decideRootFolder). This script used to read the ENVIRONMENT's account from .env.<env> instead, so after a
// shelter moved to its own account it kept answering, cleanly and with exit 0, about the ABANDONED copy.
// Now: name the shelter with --shelter <key> and it measures the tree the app serves. --environment-account keeps the old
// reading on purpose, and says so in the header line.
const si = argv.indexOf("--shelter");
const shelterKey = si > -1 ? argv[si + 1] : undefined;
const ENV_ACCOUNT = flag("--environment-account");
if (ENV_ACCOUNT === !!shelterKey) {
  console.error(
    ENV_ACCOUNT
      ? "Give --shelter <key> or --environment-account, not both."
      : `Name whose tree to measure: --shelter <key> (the tree the app serves for that shelter), or --environment-account (the account in .env.${envName}, which may be an ABANDONED copy).`,
  );
  process.exit(2);
}

const envRoot = env.GOOGLE_DRIVE_ROOT_FOLDER_ID;
let creds = { clientId: env.GOOGLE_OAUTH_CLIENT_ID, clientSecret: env.GOOGLE_OAUTH_CLIENT_SECRET, refreshToken: env.GOOGLE_OAUTH_REFRESH_TOKEN };
let root = envRoot;
let whose = `ENVIRONMENT account (.env.${envName}), not any shelter's own`;
if (shelterKey) {
  // The app's own functions read process.env; give them the environment this run was pointed at, not the shell's.
  for (const k of ["DRIVE_CREDENTIALS_KEY", "GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET", "GOOGLE_OAUTH_REFRESH_TOKEN"]) if (env[k]) process.env[k] = env[k];
  // The app's TypeScript imports without extensions; the repo's own resolve hook lets a script load it (check-script-ts-imports.mjs).
  (await import("node:module")).register("./test-support/resolve-hooks.mjs", import.meta.url);
  const { decideCredentials, decideRootFolder } = await import("../src/lib/google/shelter-drive-decide.ts");
  const { projectRef } = await import("./lib/env.mjs");
  const lit = (v) => `'${String(v).replace(/'/g, "''")}'`;
  const r = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      read_only: true,
      query: `select s.id, s.key, s.drive_root_folder_id, s.uses_environment_google, c.oauth_client_id, c.oauth_client_secret_enc, c.refresh_token_enc, c.staged, c.drive_account_email
        from public.shelters s left join public.shelter_drive_credentials c on c.shelter_id = s.id where s.key = ${lit(shelterKey)}`,
    }),
  });
  if (!r.ok) {
    console.error(`Database read failed (HTTP ${r.status}). Nothing was measured.`);
    process.exit(2);
  }
  const row = (await r.json())[0];
  if (!row) {
    console.error(`No shelter keyed "${shelterKey}" on ${envName}.`);
    process.exit(2);
  }
  const hasRow = !!row.oauth_client_id || !!row.refresh_token_enc;
  if (hasRow && !env.DRIVE_CREDENTIALS_KEY) {
    console.error(`"${shelterKey}" has its own stored Google account on ${envName}, and DRIVE_CREDENTIALS_KEY is not set here, so it cannot be decrypted. Nothing was measured.`);
    process.exit(2);
  }
  let live;
  try {
    live = await decideCredentials(
      hasRow
        ? { shelter_id: row.id, oauth_client_id: row.oauth_client_id, oauth_client_secret_enc: row.oauth_client_secret_enc, refresh_token_enc: row.refresh_token_enc, staged: row.staged }
        : null,
      row.uses_environment_google,
    );
  } catch (e) {
    console.error(`The app could not choose an account for "${shelterKey}": ${e.message} Nothing was measured.`);
    process.exit(2);
  }
  creds = { clientId: live.clientId, clientSecret: live.clientSecret, refreshToken: live.refreshToken };
  root = decideRootFolder(row.drive_root_folder_id, row.uses_environment_google, envRoot ?? null);
  whose = `shelter "${shelterKey}" via ${live.source === "env" ? "the ENVIRONMENT account (it has no account of its own)" : `its own account (${row.drive_account_email ?? "email not recorded"})`}`;
  // The divergence this exists to expose: whenever the two roots differ, say both, so a figure cannot be mistaken for the other tree.
  if (envRoot && root && envRoot !== root) {
    console.log(`NOTE: the environment's root (${envRoot}, in the environment's account) is NOT this shelter's root (${root}, ${live.source}). This run measures ${root}.`);
  }
}
if (!creds.clientId || !creds.clientSecret || !creds.refreshToken) {
  console.error(`No complete Google credentials for ${whose} on ${envName}.`);
  process.exit(2);
}
if (!root) {
  console.error(`No Drive root folder for ${whose} on ${envName}.`);
  process.exit(2);
}

const API = "https://www.googleapis.com/drive/v3";
let tok = { v: "", at: 0 };
async function token() {
  if (tok.v && Date.now() - tok.at < 45 * 60_000) return tok.v;
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: creds.clientId,
      client_secret: creds.clientSecret,
      refresh_token: creds.refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error(`token refresh failed: ${j.error ?? r.status}`);
  tok = { v: j.access_token, at: Date.now() };
  return tok.v;
}
/** Returns the Response; retries rate limits and 5xx. Callers decide what a 404 means. */
async function call(path, init = {}) {
  for (let i = 1; ; i++) {
    const res = await fetch(`${API}${path}`, {
      ...init,
      headers: { ...(init.headers ?? {}), Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
    });
    if (res.ok || res.status === 404 || i >= 5 || !(res.status === 429 || res.status >= 500 || res.status === 403)) return res;
    await new Promise((r) => setTimeout(r, 1000 * 2 ** i));
  }
}
/** Google's own reason for a refusal (never contains a credential). */
async function reason(res) {
  try {
    const j = await res.json();
    return `${j.error?.errors?.[0]?.reason ?? j.error?.status ?? "no reason given"}: ${j.error?.message ?? ""}`.slice(0, 200);
  } catch {
    return "no reason given";
  }
}
async function json(path, init) {
  const res = await call(path, init);
  if (!res.ok) throw new Error(`Drive ${res.status} on ${path.split("?")[0]}`);
  return res.json();
}

const FOLDER = "application/vnd.google-apps.folder";
const SHORTCUT = "application/vnd.google-apps.shortcut";
const kindOf = (m) => (m === FOLDER ? "folder" : m === SHORTCUT ? "shortcut" : "file");

async function permsOf(id) {
  const out = [];
  let page = "";
  do {
    const j = await json(`/files/${id}/permissions?supportsAllDrives=true&fields=nextPageToken,permissions(id,type,role)&pageSize=100${page}`);
    out.push(...(j.permissions ?? []));
    page = j.nextPageToken ? `&pageToken=${encodeURIComponent(j.nextPageToken)}` : "";
  } while (page);
  return out;
}

async function* walk() {
  const r = await json(`/files/${root}?supportsAllDrives=true&fields=id,name,mimeType`);
  yield { ...r, path: "/" + r.name };
  const queue = [{ id: root, path: "/" + r.name }];
  while (queue.length) {
    const dir = queue.shift();
    let page = "";
    do {
      const q = encodeURIComponent(`'${dir.id}' in parents and trashed=false`);
      const j = await json(
        `/files?q=${q}&supportsAllDrives=true&includeItemsFromAllDrives=true&pageSize=1000&fields=nextPageToken,files(id,name,mimeType)${page}`,
      );
      for (const f of j.files ?? []) {
        const path = `${dir.path}/${f.name}`;
        yield { ...f, path };
        if (f.mimeType === FOLDER) queue.push({ id: f.id, path });
      }
      page = j.nextPageToken ? `&pageToken=${encodeURIComponent(j.nextPageToken)}` : "";
    } while (page);
  }
}

const tally = () => ({ folder: 0, file: 0, shortcut: 0 });
const seen = tally();
const shared = tally();
const changed = tally();
let skipped = 0;
const failed = [];

console.log(`Environment: ${envName}   measuring: ${whose}   root: ${root}   mode: ${REMOVE ? "REMOVE" : RESTORE ? "RESTORE" : "report only (nothing is changed)"}`);

for await (const item of walk()) {
  const kind = kindOf(item.mimeType);
  seen[kind]++;
  try {
    const anyone = (await permsOf(item.id)).filter((p) => p.type === "anyone");
    if (anyone.length) shared[kind]++;
    if (anyone.length && !WRITE) console.log(`  shared   ${kind.padEnd(8)} ${item.path}  (${anyone.map((p) => p.role).join(",")})`);
    if (REMOVE && anyone.length) {
      for (const p of anyone) {
        const res = await call(`/files/${item.id}/permissions/${p.id}?supportsAllDrives=true`, { method: "DELETE" });
        if (!res.ok && res.status !== 404) throw new Error(`delete refused (${res.status}: ${await reason(res)})`);
      }
      changed[kind]++;
      console.log(`  removed  ${kind.padEnd(8)} ${item.path}`);
    } else if (RESTORE && !anyone.length) {
      const res = await call(`/files/${item.id}/permissions?supportsAllDrives=true`, {
        method: "POST",
        body: JSON.stringify({ type: "anyone", role: "reader" }),
      });
      if (!res.ok) throw new Error(`create refused (${res.status}: ${await reason(res)})`);
      changed[kind]++;
      console.log(`  restored ${kind.padEnd(8)} ${item.path}`);
    } else if (WRITE) {
      skipped++;
    }
  } catch (e) {
    failed.push(`${item.path}: ${e.message}`);
    console.log(`  FAILED   ${kind.padEnd(8)} ${item.path}: ${e.message}`);
    if (failed.length === 1 && flag("--stop-on-first-failure")) break;
  }
}

const line = (t) => `${t.folder} folders, ${t.file} files, ${t.shortcut} shortcuts`;
console.log("\nSummary");
console.log(`  walked:        ${line(seen)}`);
console.log(`  anyone-shared: ${line(shared)}`);
if (WRITE) {
  console.log(`  changed:       ${line(changed)}`);
  console.log(`  skipped:       ${skipped} (${REMOVE ? "already had no anyone permission" : "already shared"})`);
}
console.log(`  failed:        ${failed.length}`);
for (const f of failed) console.log(`    ${f}`);
if (failed.length) await exitWith(1);
