#!/usr/bin/env node
// READ-ONLY. One current reading of a Drive tree: per top-level folder, how many sub-folders, how many files and how
// many bytes (#drtre). Walks GOOGLE_DRIVE_ROOT_FOLDER_ID of the chosen environment and prints a dated table.
//
//   node scripts/drive-tree-reading.mjs [--env test|uat|production]      (default test = .env.local, the dev tree)
//
// INCAPABLE OF WRITING: the only network calls are one POST to Google's token endpoint (to mint an access token) and GETs
// of files.list. There is no create, copy, move, rename or delete in this file, and no flag that adds one.
//
// Prints folder names and counts only, never a file name, so the output is safe to paste into a PR on a public repo.
// A Google-native file (Doc, Sheet) has no byte size in Drive; it counts as a file and adds 0 bytes, and is reported.
import { loadEnv } from "./lib/env.mjs";

const argv = process.argv.slice(2);
const i = argv.indexOf("--env");
const envName = i > -1 ? argv[i + 1] : "test";
const FOLDER = "application/vnd.google-apps.folder";
const API = "https://www.googleapis.com/drive/v3";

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
  const env = loadEnv(envName);
  for (const k of ["GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET", "GOOGLE_OAUTH_REFRESH_TOKEN", "GOOGLE_DRIVE_ROOT_FOLDER_ID"]) {
    if (!env[k]) throw new Error(`${k} is not set for --env ${envName}.`);
  }
  const tok = await (
    await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.GOOGLE_OAUTH_CLIENT_ID,
        client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET,
        refresh_token: env.GOOGLE_OAUTH_REFRESH_TOKEN,
        grant_type: "refresh_token",
      }),
    })
  ).json();
  if (!tok.access_token) throw new Error(`token refresh failed: ${tok.error ?? "?"}`);
  const get = async (url) => {
    const r = await fetch(url, { headers: { Authorization: `Bearer ${tok.access_token}` } });
    if (!r.ok) throw new Error(`GET ${r.status}`);
    return r.json();
  };
  const children = async (id) => {
    const out = [];
    let page = "";
    do {
      const q = encodeURIComponent(`'${id}' in parents and trashed=false`);
      const j = await get(
        `${API}/files?q=${q}&pageSize=1000&fields=nextPageToken,files(id,name,mimeType,size)&supportsAllDrives=true&includeItemsFromAllDrives=true${page ? `&pageToken=${page}` : ""}`,
      );
      out.push(...j.files);
      page = j.nextPageToken ?? "";
    } while (page);
    return out;
  };
  const rootMeta = await get(`${API}/files/${env.GOOGLE_DRIVE_ROOT_FOLDER_ID}?fields=name&supportsAllDrives=true`);
  const top = await children(env.GOOGLE_DRIVE_ROOT_FOLDER_ID);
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
