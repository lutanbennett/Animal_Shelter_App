// Production only: puts one visit document in the resident's own Drive folder, Photos/Medical/<yymm>, where the app's report
// route (src/app/api/clinic-visits/[id]/report/route.ts) puts it. Returns the Drive file id. The BWM account's OAuth client.
import { readFileSync } from "node:fs";
import { RESIDENTS_FOLDER, RESIDENT_PHOTOS_FOLDER } from "../../src/lib/google/drive-folders.ts";

const FOLDER = "application/vnd.google-apps.folder";
let token;
async function api(path, init = {}, base = "https://www.googleapis.com/drive/v3", env) {
  if (!token) {
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: env.GOOGLE_OAUTH_CLIENT_ID ?? "", client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET ?? "", refresh_token: env.GOOGLE_OAUTH_REFRESH_TOKEN ?? "", grant_type: "refresh_token" }),
    });
    token = (await r.json()).access_token;
    if (!token) throw new Error("Google sign-in for Drive failed.");
  }
  const res = await fetch(`${base}${path}`, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Drive ${path.split("?")[0]} failed: ${res.status} ${await res.text()}`);
  return res.json();
}
async function folder(env, parent, name) {
  const esc = name.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  const s = new URLSearchParams({ q: `'${parent}' in parents and name = '${esc}' and mimeType = '${FOLDER}' and trashed = false`, fields: "files(id)", orderBy: "createdTime" });
  const found = (await api(`/files?${s}`, {}, undefined, env)).files?.[0]?.id;
  if (found) return found;
  return (await api("/files?fields=id", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, mimeType: FOLDER, parents: [parent] }) }, undefined, env)).id;
}
export async function driveUpload({ env, resident, date, fileName, path, mime }) {
  let rf = resident.drive_folder_id;
  if (!rf) {
    if (!env.GOOGLE_DRIVE_ROOT_FOLDER_ID) throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID is not configured.");
    const root = await folder(env, env.GOOGLE_DRIVE_ROOT_FOLDER_ID, RESIDENTS_FOLDER);
    rf = await folder(env, root, `${resident.name.trim().replace(/\//g, "-")} (${resident.resident_code})`);
    throw new Error(`${resident.name} has no Drive folder recorded; created ${rf} but not recorded. Stop and ask: the app's own upload records it.`);
  }
  const target = await folder(env, await folder(env, await folder(env, rf, RESIDENT_PHOTOS_FOLDER), "Medical"), date.slice(2, 4) + date.slice(5, 7));
  const boundary = "vdocl" + Date.now();
  const meta = JSON.stringify({ name: fileName, parents: [target] });
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`),
    readFileSync(path),
    Buffer.from(`\r\n--${boundary}--`),
  ]);
  const r = await api("/files?uploadType=multipart&fields=id", { method: "POST", headers: { "Content-Type": `multipart/related; boundary=${boundary}` }, body }, "https://www.googleapis.com/upload/drive/v3", env);
  return r.id;
}
