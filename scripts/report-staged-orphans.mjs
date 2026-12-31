#!/usr/bin/env node
// READ-ONLY report (#stgor): files in Temp/Uploads/<yyyy-mm> (UPLOADS_PATH) that no document_uploads row points at and that are older than the
// minimum age, in the folder and account the APP serves for the named shelter (the database, not the .env copy). It deletes NOTHING and has no flag that does. Prints names, ages and counts.
//
//   node scripts/report-staged-orphans.mjs --shelter <key> [--env test|uat|production] [--days 30]
//
// Cost per run, for one shelter: 2 (Temp, Uploads) + 1 (listing months) + one list per month folder (+1 per further 100 files),
// + 1 token + 1 database read. It grows with months, not with shelters' files per month, and runs only when somebody asks.
import { loadEnv } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { driveOn, readOnlyQuery, shelterDriveByKey } from "./lib/shelter-drive.mjs";
import { classifyStaged, findStagedFolder, MIN_AGE_DAYS, STAGED_FOLDER_NAME } from "./lib/staged-orphans.mjs";

const argv = process.argv.slice(2);
const arg = (n, d) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : d);
const envName = arg("--env", "test");
const days = Number(arg("--days", MIN_AGE_DAYS));
const FOLDER = "application/vnd.google-apps.folder";
let calls = 0;

async function main() {
  if (!Number.isFinite(days) || days < 1) throw new Error("--days must be a positive number.");
  const shelter = arg("--shelter");
  if (!shelter) throw new Error("--shelter <key> is required: it names whose Drive tree to read.");
  const env = loadEnv(envName);
  const query = readOnlyQuery(env);
  const account = await shelterDriveByKey({ env, query, key: shelter });
  calls++;
  console.log(`Shelter ${shelter}: folder ${account.root}, ${account.source}.`);
  const drive = driveOn(account);
  const list = async (q) => {
    const out = [];
    let pageToken = "";
    do {
      const p = new URLSearchParams({ q, fields: "nextPageToken, files(id,name,mimeType,createdTime)", pageSize: "1000", spaces: "drive", ...(pageToken && { pageToken }) });
      const j = await drive.call(`/files?${p}`);
      calls++;
      out.push(...(j.files ?? []));
      pageToken = j.nextPageToken ?? "";
    } while (pageToken);
    return out;
  };
  const root = account.root;
  const uploadsId = await findStagedFolder(list, root);
  if (!uploadsId) { console.log(`No ${STAGED_FOLDER_NAME} folder under this root: nothing to list.`); return 0; }
  const months = await list(`'${uploadsId}' in parents and mimeType = '${FOLDER}' and trashed = false`);
  const files = [];
  for (const m of months) for (const f of await list(`'${m.id}' in parents and mimeType != '${FOLDER}' and trashed = false`)) files.push({ ...f, folder: m.name });

  // Every shelter's rows: a file any row names is not an orphan.
  const rows = await query("select drive_file_id from public.document_uploads");
  calls++;
  const r = classifyStaged(files, rows.map((x) => x.drive_file_id), Date.now(), days);
  console.log(`Environment ${envName}. READ-ONLY. ${files.length} files in ${months.length} month folders: ${r.referenced} have a row, ${r.young} unreferenced but under ${days} days, ${r.orphans.length} ORPHANS. ${calls} requests.`);
  for (const o of r.orphans) console.log(`  ${o.folder}  ${o.ageDays}d  ${o.name}  (${o.id})`);
  return 0;
}
await exitWith(await main().catch((e) => { console.error(e.message); return 1; }));
