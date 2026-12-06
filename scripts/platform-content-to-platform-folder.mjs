#!/usr/bin/env node
// Move the product site's own pictures out of a shelter's Drive and into the PLATFORM folder (#pdsit).
//
//   node scripts/platform-content-to-platform-folder.mjs --env production            DRY RUN: reads, prints the plan, writes nothing
//   node scripts/platform-content-to-platform-folder.mjs --env production --copy     copies each file into <platform folder>/Product site
//   node scripts/platform-content-to-platform-folder.mjs --env production --repoint  points the platform_content rows at the copies
//
// WHAT IT DOES. platform_content (the product site's words and pictures) holds a Drive file id per picture. Those files were put in a
// shelter's Drive by the product console until #pdsit. This copies each one, with the bytes READ as the old account (the environment's
// GOOGLE_OAUTH_* identity, which owns them) and WRITTEN as the platform's own account (BACKUP_GOOGLE_OAUTH_*) into the platform
// folder (PLATFORM_DRIVE_FOLDER_ID), then moves each row onto its copy. It never falls back to a shelter root: a missing value stops it.
//
// THE ORDER, and why it is three steps: --copy changes nothing the app reads (the originals stay, the rows are untouched), so it can be
// run and checked at leisure. Then deploy the code that reads platform content as the platform account. Then --repoint, at once: between
// the deploy and --repoint the two pictures 502 (the new code cannot read the old files), and between --repoint and the deploy the old
// code cannot read the new ones. It is one window of about a minute either way, and the old files are never deleted, so
// --repoint's own map file (<from> -> <to>) is the undo.
//
// WHAT IT CANNOT UNDO: --repoint's row update is the only write the app sees. It can be reversed by the map (swap from and to), but a
// picture a product admin uploaded in the meantime would sit on a new id this script has never heard of and would be unaffected either way.
// Nothing is ever deleted from either Drive.
//
// Production: --copy and --repoint each need a person typing a sentence at the keyboard, as drive-move-to-shelter-account.mjs does.
import fs from "node:fs";
import { createInterface } from "node:readline/promises";
import { loadEnv, projectRef } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { appEnvForSupabaseUrl } from "../src/lib/app-env.ts";
import { checkAccounts, checkConfirmation, checkEnvironment } from "./lib/drive-move-guards.mjs";

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(n); return i > -1 ? argv[i + 1] : d; };
const COPY = argv.includes("--copy");
const REPOINT = argv.includes("--repoint");
const envName = arg("--env", "test");
const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";
const FOLDER = "application/vnd.google-apps.folder";
const ID = /^[A-Za-z0-9_-]{10,200}$/;
const lit = (v) => `'${String(v).replace(/'/g, "''")}'`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function tokenSource(label, id, secret, refresh) {
  let c = { v: "", at: 0 };
  return async () => {
    if (c.v && Date.now() - c.at < 45 * 60_000) return c.v;
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: "refresh_token" }),
    });
    const j = await r.json().catch(() => ({}));
    if (!j.access_token) throw new Error(`token refresh failed for the ${label} account: ${j.error ?? r.status}`);
    c = { v: j.access_token, at: Date.now() };
    return c.v;
  };
}

async function drive(tok, url, init = {}, tries = 4) {
  for (let i = 0; ; i++) {
    const res = await fetch(url, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${await tok()}` } });
    if (res.ok) return res;
    if (i < tries && (res.status === 429 || res.status >= 500)) { await wait(1000 * 2 ** i); continue; }
    throw new Error(`Drive ${init.method ?? "GET"} ${url.replace(/\?.*/, "").replace(/\/files\/[^/]+/, "/files/<id>")} -> ${res.status} ${(await res.text()).slice(0, 160)}`);
  }
}
const json = async (tok, path, init) => (await drive(tok, `${API}${path}`, init)).json();

async function main() {
  const env = loadEnv(envName);
  const appEnv = appEnvForSupabaseUrl(env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  const envErr = checkEnvironment(envName, appEnv, projectRef(env));
  if (envErr) throw new Error(envErr);
  const PROD = envName === "production";
  if (COPY && REPOINT) throw new Error("Pass --copy or --repoint, not both: they are separate steps with a deploy between them.");
  if (PROD && (COPY || REPOINT) && !process.stdin.isTTY) throw new Error("A production write must be confirmed by a person typing at the keyboard; stdin is not a terminal. Nothing was done.");

  // No fallback to a shelter root or to the app's own token: each missing value stops the run and names itself (#pdsit).
  for (const k of ["PLATFORM_DRIVE_FOLDER_ID", "BACKUP_GOOGLE_OAUTH_CLIENT_ID", "BACKUP_GOOGLE_OAUTH_CLIENT_SECRET", "BACKUP_GOOGLE_OAUTH_REFRESH_TOKEN", "GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET", "GOOGLE_OAUTH_REFRESH_TOKEN"]) {
    if (!env[k]) throw new Error(`${k} is not set for --env ${envName}. The files are read as the old account (GOOGLE_OAUTH_*) and written as the platform's (BACKUP_GOOGLE_OAUTH_* into PLATFORM_DRIVE_FOLDER_ID); there is no other way and no fallback.`);
  }
  const ref = projectRef(env);
  const query = async (sql) => {
    const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
      method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query: sql }),
    });
    const t = await r.text();
    if (!r.ok) throw new Error(`database: ${t.slice(0, 300)}`);
    return t ? JSON.parse(t) : [];
  };
  const oldTok = tokenSource("old", env.GOOGLE_OAUTH_CLIENT_ID, env.GOOGLE_OAUTH_CLIENT_SECRET, env.GOOGLE_OAUTH_REFRESH_TOKEN);
  const platTok = tokenSource("platform", env.BACKUP_GOOGLE_OAUTH_CLIENT_ID, env.BACKUP_GOOGLE_OAUTH_CLIENT_SECRET, env.BACKUP_GOOGLE_OAUTH_REFRESH_TOKEN);
  const MAP = arg("--map", `platform-content-map.${envName}.jsonl`);

  const oldWho = (await json(oldTok, "/about?fields=user(emailAddress)")).user?.emailAddress;
  const platWho = (await json(platTok, "/about?fields=user(emailAddress)")).user?.emailAddress;
  const acct = checkAccounts(oldWho, platWho);
  if (acct) throw new Error(acct);
  const dest = await json(platTok, `/files/${env.PLATFORM_DRIVE_FOLDER_ID}?fields=id,name,mimeType,trashed`);
  if (dest.mimeType !== FOLDER || dest.trashed) throw new Error(`PLATFORM_DRIVE_FOLDER_ID is not a live folder as the platform account (${dest.name}).`);

  const rows = await query(`select page, key, drive_file_id from public.platform_content where coalesce(drive_file_id, '') <> '' order by page, key`);
  const bad = rows.filter((r) => !ID.test(r.drive_file_id));
  if (bad.length) throw new Error(`${bad.length} platform_content rows hold an id that is not a Drive id; stopping.`);
  const mapped = new Map();
  if (fs.existsSync(MAP)) for (const l of fs.readFileSync(MAP, "utf8").split(/\r?\n/).filter(Boolean)) { const m = JSON.parse(l); mapped.set(m.from, m); }
  console.log(`Env ${envName} (${appEnv}), project ${ref}. Files READ as ${oldWho}, WRITTEN as ${platWho} into "${dest.name}"/Product site.`);
  console.log(`${rows.length} platform_content rows hold a picture. Already copied (${MAP}): ${mapped.size}.`);

  // Read each file once, as the old account: this is also the proof that the old account can still read what the rows name.
  const ids = [...new Set(rows.map((r) => r.drive_file_id))];
  const meta = new Map();
  for (const id of ids) meta.set(id, await json(oldTok, `/files/${id}?fields=id,name,mimeType,size,md5Checksum,trashed&supportsAllDrives=true`));
  let bytes = 0;
  for (const r of rows) {
    const m = meta.get(r.drive_file_id);
    console.log(`  ${r.page}/${r.key}: ${m.name} (${m.mimeType}, ${Number(m.size).toLocaleString()} bytes)${mapped.has(m.id) ? " -> already copied to " + mapped.get(m.id).to : ""}`);
  }
  for (const m of meta.values()) bytes += Number(m.size ?? 0);
  console.log(`${ids.length} files, ${bytes.toLocaleString()} bytes.`);

  if (!COPY && !REPOINT) {
    console.log("DRY RUN: nothing was written to Drive or the database.");
    console.log("--copy writes new files in the platform folder (changes nothing the app reads). Deploy, then --repoint moves the rows (the only write the app sees; nothing is ever deleted).");
    return 0;
  }

  const confirm = async (phrase) => {
    if (!PROD) return;
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const typed = await rl.question(`PRODUCTION. To go ahead, type exactly:  ${phrase}\n> `).finally(() => rl.close());
    const e = checkConfirmation(typed, phrase);
    if (e) throw new Error(e);
  };

  if (COPY) {
    await confirm(`COPY ${ids.length} PRODUCT SITE FILES TO ${platWho}`);
    const q = new URLSearchParams({ q: `'${env.PLATFORM_DRIVE_FOLDER_ID}' in parents and name = 'Product site' and mimeType = '${FOLDER}' and trashed = false`, fields: "files(id)" });
    let folder = (await json(platTok, `/files?${q}`)).files?.[0]?.id;
    if (!folder) folder = (await json(platTok, "/files?fields=id", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Product site", mimeType: FOLDER, parents: [env.PLATFORM_DRIVE_FOLDER_ID] }) })).id;
    for (const id of ids) {
      if (mapped.has(id)) continue;
      const m = meta.get(id);
      const bytesIn = Buffer.from(await (await drive(oldTok, `${API}/files/${id}?alt=media&supportsAllDrives=true`)).arrayBuffer());
      const boundary = "pdsit" + Date.now();
      const head = Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: m.name, parents: [folder] })}\r\n--${boundary}\r\nContent-Type: ${m.mimeType}\r\n\r\n`);
      const body = Buffer.concat([head, bytesIn, Buffer.from(`\r\n--${boundary}--`)]);
      const made = await (await drive(platTok, `${UPLOAD}/files?uploadType=multipart&fields=id,md5Checksum,size`, { method: "POST", headers: { "Content-Type": `multipart/related; boundary=${boundary}` }, body })).json();
      if (made.md5Checksum !== m.md5Checksum || Number(made.size) !== Number(m.size)) throw new Error(`The copy of ${m.name} (${made.id}) does not match the original (size or md5); stopping before it is mapped.`);
      const rec = { from: id, to: made.id, name: m.name, md5: made.md5Checksum };
      fs.appendFileSync(MAP, JSON.stringify(rec) + "\n");
      mapped.set(id, rec);
      console.log(`  copied ${m.name}: ${id} -> ${made.id} (md5 matches)`);
    }
    console.log(`COPIED. Rows untouched, originals untouched. Map: ${MAP}. Next: deploy, then --repoint.`);
    return 0;
  }

  // --repoint: every id must have a copy that the PLATFORM account can read, byte-for-byte equal, before any row moves.
  const missing = ids.filter((id) => !mapped.has(id));
  if (missing.length) throw new Error(`${missing.length} files have no copy in ${MAP}; run --copy first. Nothing was changed.`);
  for (const id of ids) {
    const m = mapped.get(id);
    const check = await json(platTok, `/files/${m.to}?fields=id,md5Checksum,trashed`);
    if (check.trashed || check.md5Checksum !== meta.get(id).md5Checksum) throw new Error(`The copy ${m.to} of ${m.name} is not readable as the platform account or differs from the original. Nothing was changed.`);
  }
  await confirm(`POINT ${rows.length} PRODUCT SITE ROWS AT ${platWho}`);
  const values = ids.map((id) => `(${lit(id)}, ${lit(mapped.get(id).to)})`).join(",");
  const updated = await query(`with u as (update public.platform_content p set drive_file_id = v.t from (values ${values}) as v(f, t) where p.drive_file_id = v.f returning 1) select count(*)::int n from u`);
  if (updated[0].n !== rows.length) throw new Error(`Updated ${updated[0].n} rows, expected ${rows.length}. Look before doing anything else; the map ${MAP} is the way back.`);
  console.log(`REPOINTED ${updated[0].n} rows onto the platform folder's copies. The originals are untouched; swap from and to in ${MAP} to undo.`);
  return 0;
}

await exitWith(await main().catch((e) => { console.error(e.message); return 1; }));
