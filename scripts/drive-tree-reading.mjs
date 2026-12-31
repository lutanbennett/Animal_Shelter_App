#!/usr/bin/env node
// READ-ONLY. One current reading of a Drive tree: per top-level folder, how many sub-folders, how many files and how
// many bytes (#drtre). Walks the folder and account the APP serves for the named shelter (the database, not the .env copy,
// which may be abandoned) and prints a dated table.
//
//   node scripts/drive-tree-reading.mjs --shelter <key> [--env test|uat|production]      (default env test = .env.local)
//
// INCAPABLE OF WRITING: the only network calls are one POST to Google's token endpoint (to mint an access token) and GETs
// of files.list. There is no create, copy, move, rename or delete in this file, and no flag that adds one.
//
// Prints folder names and counts only, never a file name, so the output is safe to paste into a PR on a public repo.
// A Google-native file (Doc, Sheet) has no byte size in Drive; it counts as a file and adds 0 bytes, and is reported.
import { loadEnv } from "./lib/env.mjs";
import { driveOn, readOnlyQuery, shelterDriveByKey } from "./lib/shelter-drive.mjs";

const argv = process.argv.slice(2);
const i = argv.indexOf("--env");
const envName = i > -1 ? argv[i + 1] : "test";
const FOLDER = "application/vnd.google-apps.folder";

/** Pure: fold a list of {name, folders, files, bytes, native} rows into a printable table. */
export function formatReading(rows, meta) {
  const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
  const mb = (b) => (b / 1e6).toFixed(1);
  const lines = [
    `Drive tree reading, ${meta.date}. Source: LIVE Drive listing, env=${meta.env}, root "${meta.root}".`,
    "folder | sub-folders | files | MB",
    ...rows.map((r) => `${r.name} | ${r.folders} | ${r.files} | ${mb(r.bytes)}${r.native ? ` (+${r.native} Google-native, no size)` : ""}`),
    `TOTAL | ${sum("folders")} | ${sum("files")} | ${mb(sum("bytes"))}`,
  ];
  return lines.join("\n");
}

async function main() {
  const si = argv.indexOf("--shelter");
  const shelter = si > -1 ? argv[si + 1] : undefined;
  if (!shelter) throw new Error("--shelter <key> is required: it names whose Drive tree to read.");
  const env = loadEnv(envName);
  const account = await shelterDriveByKey({ env, query: readOnlyQuery(env), key: shelter });
  const drive = driveOn(account);
  const get = (path) => drive.call(path);
  const children = async (id) => {
    const out = [];
    let page = "";
    do {
      const q = encodeURIComponent(`'${id}' in parents and trashed=false`);
      const j = await get(
        `/files?q=${q}&pageSize=1000&fields=nextPageToken,files(id,name,mimeType,size)&supportsAllDrives=true&includeItemsFromAllDrives=true${page ? `&pageToken=${page}` : ""}`,
      );
      out.push(...j.files);
      page = j.nextPageToken ?? "";
    } while (page);
    return out;
  };
  const rootMeta = await get(`/files/${account.root}?fields=name&supportsAllDrives=true`);
  const top = await children(account.root);
  const rows = [];
  let looseFiles = 0;
  for (const t of top) {
    if (t.mimeType !== FOLDER) {
      looseFiles++;
      continue;
    }
    const row = { name: t.name, folders: 0, files: 0, bytes: 0, native: 0 };
    const queue = [t.id];
    while (queue.length) {
      for (const c of await children(queue.shift())) {
        if (c.mimeType === FOLDER) {
          row.folders++;
          queue.push(c.id);
        } else {
          row.files++;
          if (c.size) row.bytes += Number(c.size);
          else row.native++;
        }
      }
    }
    rows.push(row);
  }
  rows.sort((a, b) => b.bytes - a.bytes);
  console.log(`Shelter ${shelter}: folder ${account.root}, ${account.source}.`);
  console.log(formatReading(rows, { date: new Date().toISOString().slice(0, 10), env: envName, root: rootMeta.name }));
  if (looseFiles) console.log(`(${looseFiles} file(s) sit directly in the root, outside any folder)`);
}

main().then(
  () => {
    process.exitCode = 0;
  },
  (e) => {
    console.error(`FAIL: ${e.message}`);
    process.exitCode = 1;
  },
);
