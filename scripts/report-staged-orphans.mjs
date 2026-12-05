#!/usr/bin/env node
// READ-ONLY report (#stgor): files in Uploads/<yyyy-mm> that no document_uploads row points at and that are older than the
// minimum age. It deletes NOTHING and has no flag that does. Prints names, ages and counts.
//
//   node scripts/report-staged-orphans.mjs [--env test|uat|production] [--days 30]
//
// Cost per run, for one shelter: 1 (Uploads folder) + 1 (listing months) + one list per month folder (+1 per further 100 files),
// + 1 token + 1 database read. It grows with months, not with shelters' files per month, and runs only when somebody asks.
import { loadEnv } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { classifyStaged, MIN_AGE_DAYS } from "./lib/staged-orphans.mjs";
import { projectRef } from "./lib/env.mjs";

const argv = process.argv.slice(2);
const arg = (n, d) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : d);
const envName = arg("--env", "test");
const days = Number(arg("--days", MIN_AGE_DAYS));
const FOLDER = "application/vnd.google-apps.folder";
let calls = 0;

async function main() {
  if (!Number.isFinite(days) || days < 1) throw new Error("--days must be a positive number.");
  const env = loadEnv(envName);
  const tok = await (await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.GOOGLE_OAUTH_CLIENT_ID, client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET, refresh_token: env.GOOGLE_OAUTH_REFRESH_TOKEN, grant_type: "refresh_token" }),
  })).json();
  calls++;
  if (!tok.access_token) throw new Error(`token refresh failed: ${tok.error ?? "?"}`);
  const list = async (q) => {
    const out = [];
    let pageToken = "";
    do {
      const p = new URLSearchParams({ q, fields: "nextPageToken, files(id,name,mimeType,createdTime)", pageSize: "1000", spaces: "drive", ...(pageToken && { pageToken }) });
      const r = await fetch(`https://www.googleapis.com/drive/v3/files?${p}`, { headers: { Authorization: `Bearer ${tok.access_token}` } });
      calls++;
      if (!r.ok) throw new Error(`drive ${r.status}`);
      const j = await r.json();
      out.push(...(j.files ?? []));
      pageToken = j.nextPageToken ?? "";
    } while (pageToken);
    return out;
  };
  const root = env.GOOGLE_DRIVE_ROOT_FOLDER_ID;
  const [uploads] = await list(`'${root}' in parents and name = 'Uploads' and mimeType = '${FOLDER}' and trashed = false`);
  if (!uploads) { console.log("No Uploads folder: nothing staged."); return 0; }
  const months = await list(`'${uploads.id}' in parents and mimeType = '${FOLDER}' and trashed = false`);
  const files = [];
  for (const m of months) for (const f of await list(`'${m.id}' in parents and mimeType != '${FOLDER}' and trashed = false`)) files.push({ ...f, folder: m.name });

  const dbr = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: "select drive_file_id from document_uploads" }),
  });
  calls++;
  if (!dbr.ok) throw new Error(`database ${dbr.status}`);
  const rows = await dbr.json();
  const r = classifyStaged(files, rows.map((x) => x.drive_file_id), Date.now(), days);
  console.log(`Environment ${envName}. READ-ONLY. ${files.length} files in ${months.length} month folders: ${r.referenced} have a row, ${r.young} unreferenced but under ${days} days, ${r.orphans.length} ORPHANS. ${calls} requests.`);
  for (const o of r.orphans) console.log(`  ${o.folder}  ${o.ageDays}d  ${o.name}  (${o.id})`);
  return 0;
}
await exitWith(await main().catch((e) => { console.error(e.message); return 1; }));
