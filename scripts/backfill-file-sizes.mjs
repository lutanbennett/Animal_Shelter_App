// One walk of a shelter's Drive tree, filling drive_file_sizes (0496, #shqta) for the files that were there before the
// app started recording sizes. Run by hand, never from a page. Re-runnable: a file that already has a row is left alone.
// Covers every shelter ticked "Uses CooperJaidee storage" (shelters.uses_platform_storage, 0497). A shelter with a
// connection of its own was moved onto the platform account, so it is read with BACKUP_GOOGLE_OAUTH_*; one with none is
// still on the environment's GOOGLE_OAUTH_*.
//
//   node --env-file=.env.local scripts/backfill-file-sizes.mjs            (counts, writes nothing)
//   node --env-file=.env.local scripts/backfill-file-sizes.mjs --apply
import { createClient } from "@supabase/supabase-js";

const FOLDER = "application/vnd.google-apps.folder";
const apply = process.argv.includes("--apply");

async function main() {
  const need = (n) => {
    if (!process.env[n]) throw new Error(`Not set: ${n}. Pass --env-file=<file>.`);
    return process.env[n];
  };
  const db = createClient(need("NEXT_PUBLIC_SUPABASE_URL"), need("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const { data: shelters, error } = await db.from("shelters").select("id, key, drive_root_folder_id").eq("uses_platform_storage", true);
  if (error) throw new Error(`Could not read the shelters: ${error.message}`);
  if (!shelters.length) return console.log("No shelter is ticked as using the platform's storage; nothing to count.");
  for (const shelter of shelters) await count(shelter);

  async function tokenFor(prefix) {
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
    return token;
  }

  async function count(shelter) {
  const { data: row, error: rowError } = await db.from("shelter_drive_credentials").select("staged").eq("shelter_id", shelter.id).maybeSingle();
  if (rowError) throw new Error(`Could not tell which account holds ${shelter.key}: ${rowError.message}`);
  const moved = row && !row.staged;
  const root = shelter.drive_root_folder_id?.trim() || (moved ? "" : need("GOOGLE_DRIVE_ROOT_FOLDER_ID"));
  if (!root) throw new Error(`${shelter.key} has no Drive folder recorded.`);
  const token = await tokenFor(moved ? "BACKUP_GOOGLE_OAUTH" : "GOOGLE_OAUTH");

  const files = [];
  const folders = [root];
  const seen = new Set();
  let calls = 0;
  while (folders.length) {
    const folder = folders.pop();
    if (seen.has(folder)) continue;
    seen.add(folder);
    let pageToken = "";
    do {
      const q = new URLSearchParams({ q: `'${folder}' in parents and trashed = false`, fields: "nextPageToken, files(id, mimeType, size, createdTime)", pageSize: "1000" });
      if (pageToken) q.set("pageToken", pageToken);
      const res = await fetch(`https://www.googleapis.com/drive/v3/files?${q}`, { headers: { Authorization: `Bearer ${token}` } });
      calls++;
      if (!res.ok) throw new Error(`Drive list failed (${res.status}); nothing is marked as counted. Run it again.`);
      const body = await res.json();
      for (const f of body.files ?? []) {
        if (f.mimeType === FOLDER) folders.push(f.id);
        else if (f.size !== undefined) files.push({ drive_file_id: f.id, shelter_id: shelter.id, size_bytes: Number(f.size), added_at: f.createdTime });
      }
      pageToken = body.nextPageToken ?? "";
    } while (pageToken);
  }
  const total = files.reduce((n, f) => n + f.size_bytes, 0);
  console.log(`${shelter.key}: ${seen.size} folders, ${files.length} files, ${(total / 1024 ** 3).toFixed(3)} GB, ${calls} Drive calls.`);
  if (!apply) return console.log("Nothing written. Add --apply to record them.");

  let added = 0;
  for (let i = 0; i < files.length; i += 500) {
    const { data, error: e } = await db.from("drive_file_sizes").upsert(files.slice(i, i + 500), { onConflict: "drive_file_id", ignoreDuplicates: true }).select("drive_file_id");
    if (e) throw new Error(`Write failed: ${e.message}`);
    added += data.length;
  }
  const { error: e2 } = await db.from("shelters").update({ storage_counted_at: new Date().toISOString() }).eq("id", shelter.id);
  if (e2) throw new Error(`Sizes written, but the count date was not: ${e2.message}`);
  console.log(`Added ${added}; ${files.length - added} already had a size.`);
  }
}

main().catch((err) => {
  console.error(`FAIL: ${err.message}`);
  process.exitCode = 1;
});
