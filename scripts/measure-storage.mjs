#!/usr/bin/env node
// READ-ONLY (#starc). What is consuming a shelter's Drive space, by category and age.
//
//   node scripts/measure-storage.mjs [--env test|uat|production]
//
// It writes nothing, anywhere: no database write, no Drive create, update, move, trash or delete, no file on disk.
// Drive is reached with GET only (the one POST is Google's token refresh) and the database with selects only.
// There is no flag that changes that. Prints counts and bytes, never a file name or an animal's name.
//
// Sizes come from Drive, not from drive_file_sizes, so it needs no backfill first.
import { createClient } from "@supabase/supabase-js";
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
import { checkEnvironment } from "./lib/drive-move-guards.mjs";
import { appEnvForSupabaseUrl } from "../src/lib/app-env.ts";

const HELP = `Usage: node scripts/measure-storage.mjs [--env test|uat|production]   (default: test)

READ-ONLY: it writes nothing and deletes nothing. It lists a shelter's Drive tree and reads the database,
then prints what holds the bytes, by area, type and age, with duplicates and unreferenced files.`;

const FOLDER = "application/vnd.google-apps.folder";
const mb = (n) => `${(n / 1024 ** 2).toFixed(1)} MB`;

const BANDS = [["under 1 year", 1], ["1 to 2 years", 2], ["2 to 3 years", 3], ["3 to 5 years", 5], ["over 5 years", Infinity]];
const bandOf = (years) => (years === null ? "unknown" : BANDS.find(([, max]) => years < max)[0]);

const { name: envName, rest } = parseEnvArg(process.argv.slice(2));
if (rest.includes("--help") || rest.includes("-h")) {
  console.log(HELP);
} else if (rest.length) {
  console.error(`Unknown argument: ${rest.join(" ")}\n\n${HELP}`);
  process.exitCode = 2;
} else {
  await main().catch((e) => {
    console.error(`FAIL: ${e.message}`);
    process.exitCode = 1;
  });
}

async function main() {
  const env = loadEnv(envName);
  const need = (n) => {
    if (!env[n]) throw new Error(`Not set for ${envName}: ${n}`);
    return env[n];
  };
  const url = need("NEXT_PUBLIC_SUPABASE_URL");
  const ref = projectRef(env);
  const wrong = checkEnvironment(envName, appEnvForSupabaseUrl(url), ref);
  if (wrong) throw new Error(wrong);
  const key = need("SUPABASE_SERVICE_ROLE_KEY");
  const db = createClient(url, key, { auth: { persistSession: false } });
  console.log(`Environment: ${envName}. Measured ${new Date().toISOString().slice(0, 10)}. READ-ONLY.`);

  const records = await readRecords(db, url, key);

  const shelters = await selectAll(db, "shelters", "*", "id");
  const creds = await selectAll(db, "shelter_drive_credentials", "shelter_id, staged", "shelter_id");
  const unread = [];
  for (const s of shelters) {
    const moved = creds.some((c) => c.shelter_id === s.id && !c.staged);
    // The same choice backfill-file-sizes.mjs makes. A shelter on its own Google cannot be read from here.
    // uses_platform_storage arrives with 0497; where that is not applied, the environment shelter is the moved one.
    const platform = s.uses_platform_storage ?? s.uses_environment_google;
    const prefix = moved ? (platform ? "BACKUP_GOOGLE_OAUTH" : null) : s.uses_environment_google ? "GOOGLE_OAUTH" : null;
    const root = s.drive_root_folder_id?.trim() || (moved ? "" : env.GOOGLE_DRIVE_ROOT_FOLDER_ID);
    if (!prefix || !root) {
      unread.push(s.key);
      continue;
    }
    console.log(`\n=== Shelter ${s.key} ===`);
    const get = await driveReader(need, prefix);
    report(await walk(get, root), records);
    const { storageQuota: q } = await get("about", { fields: "storageQuota" });
    console.log(
      `\nThe WHOLE ACCOUNT holding it: ${mb(Number(q.usage ?? 0))} used of ${q.limit ? mb(Number(q.limit)) : "unlimited"}; ` +
        `of that Drive ${mb(Number(q.usageInDrive ?? 0))}, Drive trash ${mb(Number(q.usageInDriveTrash ?? 0))}.`,
    );
  }
  if (unread.length) console.log(`\nNot measured (own Google, or no folder recorded; this script cannot read them): ${unread.join(", ")}`);
}

async function selectAll(db, table, columns, order) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    let q = db.from(table).select(columns).range(from, from + 999);
    if (order) q = q.order(order);
    const { data, error } = await q;
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

/** Every Drive file id any table names, and the record's own dates. Tables are discovered, not listed. */
async function readRecords(db, url, key) {
  const res = await fetch(`${url}/rest/v1/`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  if (!res.ok) throw new Error(`Could not list the tables (${res.status}).`);
  const { definitions } = await res.json();
  const referenced = new Set();
  const dates = new Map();
  const generated = new Set();
  const skipped = [];
  for (const [table, def] of Object.entries(definitions)) {
    // drive_file_sizes is the size ledger and file_index* are views: neither is a record pointing at a file.
    if (table === "drive_file_sizes" || table.startsWith("file_index")) continue;
    const all = Object.keys(def.properties ?? {});
    const ids = all.filter((c) => /drive_file_id$/.test(c));
    if (!ids.length) continue;
    const when = ["date_taken", "taken_at", "uploaded_at"].filter((c) => all.includes(c));
    let rows;
    try {
      rows = await selectAll(db, table, [...ids, ...when].join(", "));
    } catch (e) {
      skipped.push(e.message);
      continue;
    }
    for (const row of rows) {
      for (const c of ids) {
        const id = row[c];
        if (!id) continue;
        referenced.add(id);
        if (/^deceased_(summary|index)_|^receipt_/.test(c)) generated.add(id);
        const taken = row.date_taken ?? row.taken_at;
        const had = dates.get(id) ?? {};
        dates.set(id, { taken: had.taken ?? taken, uploaded: had.uploaded ?? row.uploaded_at });
      }
    }
  }
  if (skipped.length) console.log(`Tables not read (their files will look unreferenced):\n  ${skipped.join("\n  ")}`);
  return { referenced, dates, generated };
}

async function driveReader(need, prefix) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: need(`${prefix}_CLIENT_ID`),
      client_secret: need(`${prefix}_CLIENT_SECRET`),
      refresh_token: need(`${prefix}_REFRESH_TOKEN`),
      grant_type: "refresh_token",
    }),
  });
  const token = (await res.json()).access_token;
  if (!token) throw new Error(`Google token refresh failed for ${prefix} (${res.status}).`);
  return async (path, params) => {
    const r = await fetch(`https://www.googleapis.com/drive/v3/${path}?${new URLSearchParams(params)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!r.ok) throw new Error(`Drive read failed (${r.status}). Nothing was changed; run it again.`);
    return r.json();
  };
}

async function walk(get, root) {
  const files = [];
  const folders = [{ id: root, path: [] }];
  const seen = new Set();
  while (folders.length) {
    const folder = folders.pop();
    if (seen.has(folder.id)) continue;
    seen.add(folder.id);
    let pageToken = "";
    do {
      const body = await get("files", {
        q: `'${folder.id}' in parents and trashed = false`,
        fields: "nextPageToken, files(id, name, mimeType, size, createdTime, md5Checksum, imageMediaMetadata(time, width, height))",
        pageSize: "1000",
        ...(pageToken ? { pageToken } : {}),
      });
      for (const f of body.files ?? []) {
        if (f.mimeType === FOLDER) folders.push({ id: f.id, path: [...folder.path, f.name] });
        else files.push({ ...f, size: Number(f.size ?? 0), path: folder.path });
      }
      pageToken = body.nextPageToken ?? "";
    } while (pageToken);
  }
  return files;
}

function areaOf(path) {
  if (!path.length) return "(loose in the root)";
  if (path[0] !== "Residents") return path[0];
  const state = path[1] === "Deceased" ? "deceased" : "other";
  const medical = path.some((p) => p.trim().toLowerCase() === "medical") ? ", Medical folder" : "";
  return `Residents (${state}${medical})`;
}

function typeOf(mime) {
  if (mime.startsWith("image/")) return "photo / image";
  if (mime.startsWith("video/")) return "video";
  if (mime === "application/pdf") return "PDF";
  return "other";
}

/** The best date known for what the file IS. Drive's own date is last: a copy or an account move resets it. */
function dated(f, records) {
  const r = records.dates.get(f.id) ?? {};
  // EXIF writes "2024:03:05 10:11:12".
  const exif = f.imageMediaMetadata?.time?.replace(/^(\d{4}):(\d{2}):(\d{2})/, "$1-$2-$3");
  for (const [source, value] of [["date taken (record)", r.taken], ["date taken (in the photo)", exif], ["upload date (record)", r.uploaded], ["Drive's created date", f.createdTime]]) {
    const t = Date.parse(value ?? "");
    if (!Number.isNaN(t)) return { source, years: (Date.now() - t) / (365.25 * 86400000) };
  }
  return { source: "none", years: null };
}

function table(title, files, keyOf) {
  const groups = new Map();
  for (const f of files) {
    const g = groups.get(keyOf(f)) ?? { n: 0, bytes: 0 };
    groups.set(keyOf(f), { n: g.n + 1, bytes: g.bytes + f.size });
  }
  console.log(`\n${title}`);
  for (const [k, g] of [...groups].sort((a, b) => b[1].bytes - a[1].bytes)) {
    console.log(`  ${k.padEnd(52)} ${String(g.n).padStart(6)} files  ${mb(g.bytes).padStart(12)}`);
  }
  if (!groups.size) console.log("  none");
}

function report(files, records) {
  const total = files.reduce((n, f) => n + f.size, 0);
  console.log(`Total in the shelter's tree: ${files.length} files, ${mb(total)}.`);
  for (const f of files) Object.assign(f, { area: areaOf(f.path), type: typeOf(f.mimeType), when: dated(f, records) });
  table("By area", files, (f) => f.area);
  table("By type", files, (f) => f.type);
  table("By age", files, (f) => bandOf(f.when.years));
  table("By area, type and age", files, (f) => `${f.area} | ${f.type} | ${bandOf(f.when.years)}`);
  table("Where the age came from", files, (f) => f.when.source);

  const photos = files.filter((f) => f.type === "photo / image");
  const longSide = (f) => Math.max(f.imageMediaMetadata?.width ?? 0, f.imageMediaMetadata?.height ?? 0);
  table("Photos by longer side", photos, (f) => (!longSide(f) ? "unknown" : longSide(f) > 1600 ? "over 1600px" : "1600px or less"));

  // Duplicates: identical content (Drive's md5), counting every copy beyond the first.
  const byHash = new Map();
  for (const f of files) {
    if (!f.md5Checksum) continue;
    const k = `${f.md5Checksum}:${f.size}`;
    byHash.set(k, [...(byHash.get(k) ?? []), f]);
  }
  const extras = [];
  for (const copies of byHash.values()) {
    if (copies.length < 2) continue;
    // Keep one a record points at; the rest are the extra copies.
    copies.sort((a, b) => records.referenced.has(b.id) - records.referenced.has(a.id));
    extras.push(...copies.slice(1));
  }
  table("Exact duplicates: the extra copies only", extras, (f) =>
    records.referenced.has(f.id) ? "extra copy that a record points at (in use)" : "extra copy no record points at",
  );
  table("Files no record points at (includes the extra copies above)", files.filter((f) => !records.referenced.has(f.id)), (f) => `${f.area} | ${f.type}`);
  table("Generated by the app (death summaries, indexes, receipts)", files.filter((f) => records.generated.has(f.id)), (f) => f.type);
}
