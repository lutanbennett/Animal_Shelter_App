// One walk of a shelter's Drive tree, filling drive_file_sizes (0496, #shqta) for the files that were there before the
// app started recording sizes. Run by hand, never from a page. Re-runnable: a file that already has a row is left alone.
// Only for the shelter on the environment's Google account (shelters.uses_environment_google), whose credentials these are.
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
  const { data: shelter, error } = await db.from("shelters").select("id, key, drive_root_folder_id").eq("uses_environment_google", true).maybeSingle();
  if (error || !shelter) throw new Error(`No shelter on the environment's Google account: ${error?.message ?? "none flagged"}`);
  const root = shelter.drive_root_folder_id?.trim() || need("GOOGLE_DRIVE_ROOT_FOLDER_ID");

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: need("GOOGLE_OAUTH_CLIENT_ID"),
      client_secret: need("GOOGLE_OAUTH_CLIENT_SECRET"),
      refresh_token: need("GOOGLE_OAUTH_REFRESH_TOKEN"),
      grant_type: "refresh_token",
    }),
  });
  const token = (await tokenRes.json()).access_token;
  if (!token) throw new Error(`Google token refresh failed (${tokenRes.status}).`);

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

main().catch((err) => {
  console.error(`FAIL: ${err.message}`);
  process.exitCode = 1;
});
