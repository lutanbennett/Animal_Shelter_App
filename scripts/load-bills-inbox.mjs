// exit-ok: stop() exits only before any request is open; later failures throw (see Refusal)
// Fill the Bills inbox from a Drive folder of bill photos: the bulk path the bills importer's photo_filename join needs
// (#blimp, docs/decisions/2026-12-10-bills-inbox-bulk-load.md). Shape follows scripts/upload-blood-work.mjs.
//
//   node scripts/load-bills-inbox.mjs --folder <drive folder id> --as <email> [--env production] [--apply]
//
// Without --apply it reads Drive and the database, runs the whole write inside begin...rollback and prints what it WOULD have done.
// With --apply it commits. It is safe to run again: a Drive file already attached anywhere is skipped, so a second run adds nothing.
//
// WHAT IT WRITES, per image: one bills_inbox card (taken_by = --as) and one attachments row on it (owner_type bill_inbox,
// drive_file_id = the file's own Drive id, file_name = the file's name EXACTLY, date_taken = the file's Drive created time on the
// shelter's clock). The photo is attached IN PLACE: nothing is copied, moved or renamed on Drive, so the source folder is exactly as it was.
// One photo per card, as the Bills page's own "Add bills" makes them. The importer later moves the attachment onto the bill it files.
//
// WHAT IT REFUSES / REPORTS (nothing is guessed):
//   - a file that is not an image or PDF the app accepts is listed under "skipped", never attached
//   - TWO FILES WITH THE SAME NAME: the importer's join is by name and rejects a name that matches two photos (photoMany), so
//     those would never join. They ARE attached (the photos are real) but are listed under "duplicateNames" so a person can fix them
//   - a file already in the app (any owner) is skipped under "alreadyThere"
//   --recursive walks sub-folders; otherwise only the folder's own files are read.
// Test and production share one Drive account, so the same folder id works for both; --env production writes the live database.

import { loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { appEnvForSupabaseUrl } from "../src/lib/app-env.ts";
import { scriptShelterId } from "./lib/shelter-env.mjs";

const LIVE_REF = "dbkodyyxxhtygxcxmfcu";
const FOLDER_MIME = "application/vnd.google-apps.folder";
const SHELTER_TZ = "Asia/Bangkok";
const ACCEPTED = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"]); // = ALLOWED_MIME_TYPES in src/lib/bills/upload.ts
const BATCH = 100;

const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const value = (flag) => argv.flatMap((a, i) => (a === flag && argv[i + 1] !== undefined ? [argv[i + 1]] : []))[0];
const apply = argv.includes("--apply");
const recursive = argv.includes("--recursive");

class Refusal extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}
const fail = (message, code = 1) => {
  throw new Refusal(message, code);
};
function stop(message, code) {
  console.log(JSON.stringify({ ok: false, error: message }, null, 2));
  process.exit(code);
}

if (envName === "uat") stop("There is no UAT database yet. Use --env production for the live site, or leave --env out for test.", 2);
const live = envName === "production";
const env = loadEnv(envName);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const rightDatabase = live
  ? Boolean(url) && appEnvForSupabaseUrl(url) === "production" && refOf(env) === LIVE_REF
  : Boolean(url) && appEnvForSupabaseUrl(url) === "dev";
if (!rightDatabase) stop(`NEXT_PUBLIC_SUPABASE_URL (${url ?? "not set"}) is not the ${live ? "live" : "test"} database.`, 2);
if (!env.SUPABASE_ACCESS_TOKEN) stop("SUPABASE_ACCESS_TOKEN is required (it is what reaches the Management API).", 2);
const projectRef = refOf(env);

async function query(statement) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: statement }),
  });
  const text = await res.text();
  if (!res.ok) {
    let message = text;
    try {
      message = JSON.parse(text).message ?? text;
    } catch {
      // not JSON
    }
    throw new Error(message);
  }
  return text ? JSON.parse(text) : [];
}
const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
/** Every shelter_id column defaults to current_shelter_id(), which reads this header; the Management API sends none. */
const inShelter = (id) => `select set_config('request.headers', json_build_object('x-shelter-id', ${q(id)})::text, true);`;

let accessToken;
async function drive(path) {
  if (!accessToken) {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.GOOGLE_OAUTH_CLIENT_ID ?? "",
        client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET ?? "",
        refresh_token: env.GOOGLE_OAUTH_REFRESH_TOKEN ?? "",
        grant_type: "refresh_token",
      }),
    });
    const body = await res.json();
    if (!body.access_token) throw new Error(`Google sign-in for Drive failed: ${body.error_description ?? body.error ?? res.status}`);
    accessToken = body.access_token;
  }
  const res = await fetch(`https://www.googleapis.com/drive/v3${path}`, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw new Error(`Drive GET ${path.split("?")[0]} failed: ${res.status} ${await res.text()}`);
  return res.json();
}

/** Every non-trashed child of a folder, all pages (a Drive page holds at most 1,000). */
async function children(parentId) {
  const out = [];
  let pageToken;
  do {
    const search = new URLSearchParams({
      q: `'${parentId}' in parents and trashed = false`,
      fields: "nextPageToken,files(id,name,mimeType,createdTime,size)",
      orderBy: "name",
      pageSize: "1000",
      ...(pageToken ? { pageToken } : {}),
    });
    const page = await drive(`/files?${search}`);
    out.push(...(page.files ?? []));
    pageToken = page.nextPageToken;
  } while (pageToken);
  return out;
}

async function listFiles(folderId) {
  const files = [];
  const todo = [folderId];
  while (todo.length) {
    for (const f of await children(todo.shift())) {
      if (f.mimeType === FOLDER_MIME) {
        if (recursive) todo.push(f.id);
      } else files.push(f);
    }
  }
  return files;
}

const shelterDay = (iso) => new Intl.DateTimeFormat("en-CA", { timeZone: SHELTER_TZ }).format(new Date(iso));

/** What the importer's join will make of these names: the same name on two photos never joins. Pure, so it is easy to check. */
function duplicateNames(files) {
  const seen = new Map();
  for (const f of files) seen.set(f.name, [...(seen.get(f.name) ?? []), f.id]);
  return [...seen].filter(([, ids]) => ids.length > 1).map(([name, ids]) => ({ name, count: ids.length, ids }));
}

async function main() {
  const folder = value("--folder")?.trim();
  if (!folder) fail("--folder <drive folder id> is required.", 2);
  const email = value("--as");
  if (!email) fail("--as <email> is required: the person the cards are taken by.", 2);
  const [actor] = await query(`select id from auth.users where lower(email) = lower(${q(email)})`);
  if (!actor) fail(`No user with the email given to --as in the ${live ? "live" : "test"} database.`, 2);
  const shelter = scriptShelterId(env, envName);
  if (!shelter) fail(`${envName === "production" ? "SHELTER_ID" : "DEV_SHELTER_ID"} is not set, so the rows would take no shelter and be invisible.`, 2);

  const all = await listFiles(folder);
  const images = all.filter((f) => ACCEPTED.has(f.mimeType));
  const skipped = all.filter((f) => !ACCEPTED.has(f.mimeType)).map((f) => ({ id: f.id, name: f.name, mimeType: f.mimeType }));

  const have = new Set();
  for (let i = 0; i < images.length; i += 500) {
    const ids = images.slice(i, i + 500).map((f) => q(f.id)).join(",");
    for (const r of await query(`select drive_file_id from attachments where drive_file_id in (${ids})`)) have.add(r.drive_file_id);
  }
  const todo = images.filter((f) => !have.has(f.id));
  const alreadyThere = images.length - todo.length;

  let written = 0;
  for (let i = 0; i < todo.length; i += BATCH) {
    const rows = todo.slice(i, i + BATCH);
    const values = rows.map((f) => `(gen_random_uuid(), ${q(f.id)}, ${q(f.name)}, ${q(shelterDay(f.createdTime))}::date)`).join(",");
    // Card ids are made up front so each photo is tied to its own card by id, not by row order.
    const sql = `
      ${inShelter(shelter)}
      with src(card_id, drive_file_id, file_name, date_taken) as (values ${values}),
      cards as (
        insert into bills_inbox (id, taken_by) select card_id, ${q(actor.id)}::uuid from src returning id
      )
      insert into attachments (owner_type, owner_id, drive_file_id, file_name, date_taken, uploaded_by)
      select 'bill_inbox', s.card_id, s.drive_file_id, s.file_name, s.date_taken, ${q(actor.id)}::uuid
      from src s where exists (select 1 from cards c where c.id = s.card_id);`;
    await query(`begin; ${sql} ${apply ? "commit" : "rollback"};`);
    written += rows.length;
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        env: envName,
        applied: apply,
        folder,
        found: all.length,
        images: images.length,
        alreadyThere,
        [apply ? "attached" : "wouldAttach"]: apply ? written : todo.length,
        skipped,
        duplicateNames: duplicateNames(images),
      },
      null,
      2,
    ),
  );
}

try {
  await main();
} catch (e) {
  console.log(JSON.stringify({ ok: false, error: e.message }, null, 2));
  process.exitCode = e instanceof Refusal ? e.code : 1;
}
