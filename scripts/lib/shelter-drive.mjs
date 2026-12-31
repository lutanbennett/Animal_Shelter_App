// The Google account and root folder the APP uses for one shelter, for a loader that files into that shelter's Drive (#vdocl).
// A shelter's account lives in the database since 0404, so the environment's own GOOGLE_OAUTH_* may be an ABANDONED copy: files
// put there upload cleanly and the app can never open them. The choice is the app's own (decideCredentials / decideRootFolder).
// Never prints or returns anything in an error that holds a token or a secret.
import { register } from "node:module";
import { ledgerFor } from "./storage-ledger.mjs";

const FOLDER_MIME = "application/vnd.google-apps.folder";
const lit = (v) => `'${String(v).replace(/'/g, "''")}'`;

/** { clientId, clientSecret, refreshToken, root, account }. Throws, in plain words, when the app itself could not choose. */
export async function shelterDriveAccount({ env, query, shelterId }) {
  for (const k of ["DRIVE_CREDENTIALS_KEY", "GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET", "GOOGLE_OAUTH_REFRESH_TOKEN"]) if (env[k]) process.env[k] = env[k];
  register("../test-support/resolve-hooks.mjs", import.meta.url);
  const { decideCredentials, decideRootFolder } = await import("../../src/lib/google/shelter-drive-decide.ts");
  const [row] = await query(`select s.id, s.drive_root_folder_id, s.uses_environment_google, c.shelter_id, c.oauth_client_id, c.oauth_client_secret_enc, c.refresh_token_enc, c.staged, c.drive_account_email
    from public.shelters s left join public.shelter_drive_credentials c on c.shelter_id = s.id where s.id = ${lit(shelterId)}`);
  if (!row) throw new Error(`There is no shelter ${shelterId}, so its Google account cannot be found.`);
  if (row.shelter_id && !row.staged && !env.DRIVE_CREDENTIALS_KEY) throw new Error("The shelter has its own Google account and DRIVE_CREDENTIALS_KEY is not set here, so it cannot be used. Nothing was uploaded.");
  const live = await decideCredentials(row.shelter_id ? row : null, row.uses_environment_google);
  const root = decideRootFolder(row.drive_root_folder_id, row.uses_environment_google, env.GOOGLE_DRIVE_ROOT_FOLDER_ID ?? null);
  if (!root) throw new Error("The shelter has no Drive root folder recorded. Nothing was uploaded.");
  return { source: live.source === "env" ? "environment account" : "the shelter's own account", clientId: live.clientId, clientSecret: live.clientSecret, refreshToken: live.refreshToken, root, account: live.source === "env" ? "the environment's account" : (row.drive_account_email ?? "the shelter's own account"), ledger: ledgerFor(env, row.id) };
}

/** shelterDriveAccount() for a shelter named by its key, as a script's --shelter does (#drtre t3). */
export async function shelterDriveByKey({ env, query, key }) {
  const [row] = await query(`select id from public.shelters where key = ${lit(key)}`);
  if (!row) throw new Error(`No shelter keyed "${key}".`);
  return { shelterId: row.id, ...(await shelterDriveAccount({ env, query, shelterId: row.id })) };
}

/** A read-only SQL runner for one environment, over the Management API. */
export function readOnlyQuery(env, fetchImpl = fetch) {
  const ref = new URL(env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0];
  return async (sql) => {
    const r = await fetchImpl(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: sql, read_only: true }),
    });
    if (!r.ok) throw new Error(`Database read failed (HTTP ${r.status}).`);
    return r.json();
  };
}

/** A small Drive client on ONE account: call(path, init, base), folder(parent, name), upload({ parent, name, mime, bytes }), trash(id).
 *  upload and trash keep the storage ledger (account.ledger, set by shelterDriveAccount) and refuse an account without one. */
export function driveOn(account, fetchImpl = fetch) {
  const ledger = () => {
    if (!account.ledger) throw new Error("This Drive account has no storage ledger, so it may only read. Get it from shelterDriveAccount().");
    return account.ledger;
  };
  let token, tokenUntil = 0;
  // A Google access token lasts about an hour: renewed a minute early, and once more if Drive still answers 401 (a long loader run).
  async function getToken(force = false) {
    if (!force && token && Date.now() < tokenUntil) return token;
    const r = await fetchImpl("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: account.clientId ?? "", client_secret: account.clientSecret ?? "", refresh_token: account.refreshToken ?? "", grant_type: "refresh_token" }),
    });
    const j = await r.json();
    if (!j.access_token) throw new Error(`Google sign-in for Drive failed: ${j.error ?? r.status}`);
    token = j.access_token;
    tokenUntil = Date.now() + Math.max(0, (Number(j.expires_in) || 3600) - 60) * 1000;
    return token;
  }
  async function call(path, init = {}, base = "https://www.googleapis.com/drive/v3") {
    let res;
    for (let attempt = 0; attempt < 2; attempt++) {
      res = await fetchImpl(`${base}${path}`, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${await getToken(attempt > 0)}` } });
      if (res.status !== 401) break;
    }
    if (!res.ok) throw new Error(`Drive ${init.method ?? "GET"} ${path.split("?")[0]} failed: ${res.status} ${await res.text()}`);
    return res.json();
  }
  /** The raw bytes of a file (alt=media), with the same renewal. Throws with the status on anything but 200. */
  async function bytes(path) {
    let res;
    for (let attempt = 0; attempt < 2; attempt++) {
      res = await fetchImpl(`https://www.googleapis.com/drive/v3${path}`, { headers: { Authorization: `Bearer ${await getToken(attempt > 0)}` } });
      if (res.status !== 401) break;
    }
    if (!res.ok) throw new Error(`Drive download failed: ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  }
  // Oldest folder of that name wins, as findOrCreateFolder in src/lib/google/drive.ts does.
  async function folder(parent, name) {
    const esc = name.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    const s = new URLSearchParams({ q: `'${parent}' in parents and name = '${esc}' and mimeType = '${FOLDER_MIME}' and trashed = false`, fields: "files(id)", orderBy: "createdTime" });
    const found = (await call(`/files?${s}`)).files?.[0]?.id;
    if (found) return found;
    return (await call("/files?fields=id", { method: "POST", headers: { "Content-Type": "application/json; charset=UTF-8" }, body: JSON.stringify({ name, mimeType: FOLDER_MIME, parents: [parent] }) })).id;
  }
  async function upload({ parent, name, mime, bytes }) {
    const books = ledger();
    const boundary = `loader${Date.now()}`;
    const body = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: [parent] })}\r\n--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`),
      bytes,
      Buffer.from(`\r\n--${boundary}--`),
    ]);
    const { id } = await call("/files?uploadType=multipart&fields=id", { method: "POST", headers: { "Content-Type": `multipart/related; boundary=${boundary}` }, body }, "https://www.googleapis.com/upload/drive/v3");
    await books.record(id, bytes.length);
    return id;
  }
  async function trash(id) {
    const books = ledger();
    const done = await call(`/files/${encodeURIComponent(id)}?fields=id`, { method: "PATCH", headers: { "Content-Type": "application/json; charset=UTF-8" }, body: JSON.stringify({ trashed: true }) });
    await books.forget(id);
    return done;
  }
  return { call, folder, upload, trash, bytes };
}
