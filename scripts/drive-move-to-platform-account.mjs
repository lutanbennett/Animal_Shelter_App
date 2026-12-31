// Move a shelter's files onto the PLATFORM's own Google account (#eqzfp).
//
// Sibling of drive-move-to-shelter-account.mjs, which moves the other way: that one copies the
// environment's tree into a shelter's OWN account, using the consent the shelter gave. This one
// copies the same originals into the PLATFORM's account (BACKUP_GOOGLE_OAUTH_*, the identity the
// backups and the platform folder already use), for a shelter whose own Google has no room.
//
//   (no flag)   DRY RUN. Walks the source tree, counts it, reads the platform account's free space. Writes nothing.
//   --apply     Copies: bytes are DOWNLOADED with the environment credentials and UPLOADED with the platform's.
//               Resumable through the map file; re-run to pick up what is missing. Changes nothing the app reads.
//   --go-live   Remaps the database onto the copies, points the shelter's root at the new folder, and rewrites the
//               shelter's credentials row to the platform account, in ONE request so no read sees half of it.
//
// WHY THE REMAP NEEDS --prior, AND IT IS THE WHOLE SUBTLETY. The database may already have been remapped onto a
// previous copy (the shelter's own account). This script's own map is <original id> -> <platform id>, but the database
// holds the PREVIOUS copy's ids. --prior <that run's map> is joined on the original id, so the pairs written are
// <what the database holds now> -> <platform id>. Without it, a remap after an earlier move matches nothing and
// silently does nothing. With no earlier move, omit it.
//
// The default source stays GOOGLE_DRIVE_ROOT_FOLDER_ID on purpose (#drtre t3): this copies the ENVIRONMENT's originals
// with its credentials, even where the database already names a later copy (that is what --prior is for).
//
// Production needs --backup <a dump made in the last 6 hours> and a sentence typed at the keyboard, exactly as the
// sibling script does. The source files are never modified, moved or deleted: both earlier copies stay intact, which
// is what makes this reversible.
import fs from "node:fs";
import { createInterface } from "node:readline/promises";
import { loadEnv, projectRef } from "./lib/env.mjs";
import { ledgerUpsertSql } from "./lib/storage-ledger.mjs";
import { exitWith } from "./lib/exit.mjs";
import { decryptSecret, encryptSecret } from "../src/lib/google/drive-credentials-crypto.ts";
import { appEnvForSupabaseUrl } from "../src/lib/app-env.ts";
import { checkBackupFile, checkConfirmation, checkEnvironment, dumpSkipLines, walkTree } from "./lib/drive-move-guards.mjs";

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(n); return i > -1 ? argv[i + 1] : d; };
const APPLY = argv.includes("--apply");
const GO_LIVE = argv.includes("--go-live");
const envName = arg("--env", "test");
const SHELTER = arg("--shelter", "lanna");
const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";
const FOLDER = "application/vnd.google-apps.folder";
const ID = /^[A-Za-z0-9_-]{10,200}$/;
const lit = (v) => `'${String(v).replace(/'/g, "''")}'`;
const gb = (n) => (n / 1024 ** 3).toFixed(2) + " GB";

function tokenSource(creds) {
  let c = { v: "", at: 0 };
  return async () => {
    if (c.v && Date.now() - c.at < 45 * 60_000) return c.v;
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: creds.id, client_secret: creds.secret, refresh_token: creds.refresh, grant_type: "refresh_token" }),
    });
    const j = await r.json().catch(() => ({}));
    if (!j.access_token) throw new Error(`token refresh failed for the ${creds.label} account: ${j.error ?? r.status}`);
    c = { v: j.access_token, at: Date.now() };
    return c.v;
  };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function fetchRetry(tok, url, init = {}, tries = 5) {
  for (let i = 1; ; i++) {
    let res;
    try { res = await fetch(url, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${await tok()}` } }); }
    catch (e) { if (i < tries) { await wait(1000 * 2 ** i); continue; } throw e; }
    if (res.ok) return res;
    if (i < tries && (res.status === 429 || res.status >= 500 || res.status === 403)) { await wait(1000 * 2 ** i); continue; }
    throw new Error(`Drive ${init.method ?? "GET"} ${url.replace(/\?.*/, "").replace(/\/files\/[^/]+/, "/files/<id>")} -> ${res.status} ${(await res.text()).slice(0, 160)}`);
  }
}
const json = async (tok, path, init) => (await fetchRetry(tok, `${API}${path}`, init)).json();

// The listing only; what gets copied is decided by walkTree (lib/drive-move-guards.mjs), shared with the sibling script.
async function walk(tok, root) {
  const rootInfo = await json(tok, `/files/${root}?fields=id,name`);
  const children = async (id) => {
    const out = [];
    let page = "";
    do {
      const p = new URLSearchParams({ q: `'${id}' in parents and trashed = false`, fields: "nextPageToken,files(id,name,mimeType,size)", pageSize: "1000" });
      if (page) p.set("pageToken", page);
      const j = await json(tok, `/files?${p}`);
      out.push(...(j.files ?? []));
      page = j.nextPageToken ?? "";
    } while (page);
    return out;
  };
  return { rootInfo, ...(await walkTree(children, root, rootInfo.name)) };
}

async function main() {
  const PROD = envName === "production";
  const env = loadEnv(envName);
  const appEnv = appEnvForSupabaseUrl(env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  const envErr = checkEnvironment(envName, appEnv, projectRef(env));
  if (envErr) throw new Error(envErr);
  if (!env.DRIVE_CREDENTIALS_KEY) throw new Error("DRIVE_CREDENTIALS_KEY is not set for this environment; the shelter's row could not be rewritten.");

  if (PROD && (APPLY || GO_LIVE)) {
    const e = checkBackupFile(arg("--backup", null), envName);
    if (e) throw new Error(e);
  }

  const ref = projectRef(env);
  const query = async (sql) => {
    const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
      method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: sql }),
    });
    if (!r.ok) throw new Error(`database query failed: ${r.status} ${(await r.text()).slice(0, 200)}`);
    return r.json();
  };

  const [shelter] = await query(`select id, key, drive_root_folder_id from public.shelters where key = ${lit(SHELTER)}`);
  if (!shelter) throw new Error(`No shelter with key ${SHELTER}.`);

  const oldTok = tokenSource({ label: "source", id: env.GOOGLE_OAUTH_CLIENT_ID, secret: env.GOOGLE_OAUTH_CLIENT_SECRET, refresh: env.GOOGLE_OAUTH_REFRESH_TOKEN });
  const platId = env.BACKUP_GOOGLE_OAUTH_CLIENT_ID, platSecret = env.BACKUP_GOOGLE_OAUTH_CLIENT_SECRET, platRefresh = env.BACKUP_GOOGLE_OAUTH_REFRESH_TOKEN;
  if (!platId || !platSecret || !platRefresh) throw new Error("BACKUP_GOOGLE_OAUTH_CLIENT_ID/SECRET/REFRESH_TOKEN must all be set: that is the platform account this moves files onto.");
  const newTok = tokenSource({ label: "platform", id: platId, secret: platSecret, refresh: platRefresh });

  const SOURCE = arg("--source", env.GOOGLE_DRIVE_ROOT_FOLDER_ID);
  if (!ID.test(SOURCE ?? "")) throw new Error("No source folder: pass --source, or set GOOGLE_DRIVE_ROOT_FOLDER_ID.");

  const MAP = arg("--map", `drive-move-map.${envName}.${SHELTER}.platform.jsonl`);
  const mapped = new Map(); let newRoot = null;
  if (fs.existsSync(MAP)) for (const l of fs.readFileSync(MAP, "utf8").split(/\r?\n/).filter(Boolean)) { const m = JSON.parse(l); mapped.set(m.from, m.to); if (m.kind === "root") newRoot = m.to; }
  const record = (m) => { mapped.set(m.from, m.to); fs.appendFileSync(MAP, JSON.stringify(m) + "\n"); };

  const oldWho = (await json(oldTok, "/about?fields=user(emailAddress)")).user?.emailAddress;
  const newAbout = await json(newTok, "/about?fields=storageQuota,user(emailAddress)");
  const newWho = newAbout.user?.emailAddress;
  if (!oldWho || !newWho) throw new Error("Could not read which Google account is which; refusing rather than guessing.");
  if (oldWho.toLowerCase() === newWho.toLowerCase()) throw new Error(`Source and platform are the SAME account (${newWho}); that would copy nothing anywhere.`);

  const { rootInfo, folders, files, skipped, dumps } = await walk(oldTok, SOURCE);
  const bytes = files.reduce((s, f) => s + f.size, 0);
  const limit = newAbout.storageQuota?.limit ? Number(newAbout.storageQuota.limit) : null;
  const free = limit === null ? null : limit - Number(newAbout.storageQuota?.usage ?? 0);
  console.log(`Env ${envName} (${appEnv}), shelter ${SHELTER}. SOURCE account ${oldWho} -> PLATFORM account ${newWho}.`);
  console.log(`Source "${rootInfo.name}": ${folders.length} folders, ${files.length} files, ${gb(bytes)}; ${skipped.length} Google-native files skipped (not exported).`);
  for (const l of dumpSkipLines(dumps)) console.log(l);
  console.log(`Platform free space: ${free === null ? "unlimited" : gb(free)}. Already mapped: ${mapped.size} (${MAP}).`);
  if (!(free === null || free > bytes)) { console.log("Fits: NO. Stop."); return 1; }

  // The pairs the remap will write, worked out now so the dry run can report them.
  const PRIOR = arg("--prior", null);
  const prior = new Map();
  if (PRIOR) {
    if (!fs.existsSync(PRIOR)) throw new Error(`--prior ${PRIOR} does not exist. It is the earlier move's map, joined on the original id.`);
    for (const l of fs.readFileSync(PRIOR, "utf8").split(/\r?\n/).filter(Boolean)) { const m = JSON.parse(l); prior.set(m.from, m.to); }
    console.log(`Prior map: ${prior.size} entries (${PRIOR}) — the database holds THOSE ids, so they are what gets rewritten.`);
  } else {
    console.log("No --prior given: the database is assumed to hold the ORIGINAL ids.");
  }
  const pairsFor = () => [...mapped].filter(([from, to]) => ID.test(from) && ID.test(to)).map(([from, to]) => [prior.get(from) ?? from, to]).filter(([a, b]) => ID.test(a) && ID.test(b));

  if (!APPLY && !GO_LIVE) { console.log("DRY RUN: nothing was written anywhere. --apply copies; --go-live finishes."); return 0; }

  const confirm = async (step) => {
    if (!PROD) return;
    const phrase = `${step === "go-live" ? "GO LIVE" : "COPY"} ${SHELTER} TO ${newWho}`;
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const typed = await rl.question(`PRODUCTION. To go ahead, type exactly:  ${phrase}\n> `).finally(() => rl.close());
    const e = checkConfirmation(typed, phrase);
    if (e) throw new Error(e);
  };

  if (APPLY) {
    await confirm("apply");
    if (!newRoot) {
      const r = await json(newTok, "/files?fields=id", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: `${rootInfo.name} (${SHELTER})`, mimeType: FOLDER }) });
      newRoot = r.id; record({ from: SOURCE, to: newRoot, kind: "root", path: rootInfo.name });
      console.log("Made the shelter's root in the platform account.");
    } else console.log("Resuming into the existing root.");
    // Folders are made one at a time and there are hundreds: say so, or minutes of silence look like a hung run.
    const toMake = folders.filter((f) => !mapped.has(f.id)).length;
    if (toMake) console.log(`Making ${toMake} folder(s) in the platform account…`);
    let madeFolders = 0;
    for (const f of folders) {
      if (mapped.has(f.id)) continue;
      const r = await json(newTok, "/files?fields=id", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: f.name, mimeType: FOLDER, parents: [mapped.get(f.parent)] }) });
      record({ from: f.id, to: r.id, kind: "folder", path: f.path });
      if (++madeFolders % 50 === 0) console.log(`  ${madeFolders} of ${toMake} folders made…`);
    }
    if (toMake) console.log(`All ${toMake} folder(s) made. Copying files…`);
    let done = 0, failed = 0, doneBytes = 0;
    for (const f of files) {
      if (mapped.has(f.id)) continue;
      let err;
      for (let a = 1; a <= 3; a++) try {
        err = null;
        const src = await fetchRetry(oldTok, `${API}/files/${f.id}?alt=media&supportsAllDrives=true`);
        const start = await fetchRetry(newTok, `${UPLOAD}/files?uploadType=resumable&fields=id`, {
          method: "POST", headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": f.mime, "X-Upload-Content-Length": String(f.size) },
          body: JSON.stringify({ name: f.name, parents: [mapped.get(f.parent)] }),
        });
        const loc = start.headers.get("location");
        if (!loc) throw new Error("no upload location");
        const up = await fetch(loc, { method: "PUT", headers: { "Content-Length": String(f.size), "Content-Type": f.mime }, body: f.size ? src.body : "", duplex: "half" });
        if (!up.ok) throw new Error(`upload -> ${up.status}`);
        const id = (await up.json()).id;
        record({ from: f.id, to: id, kind: "file", path: f.path });
        doneBytes += f.size;
        if (++done % 25 === 0) console.log(`  ${done} files copied (${gb(doneBytes)})…`);
        break;
      } catch (e) { err = e; await wait(2000 * a); }
      if (err) { const e = err; failed++; console.error(`  FAILED ${f.path}: ${e.message}`); }
    }
    console.log(`Copied ${done} files this run; ${failed} failed. Map ${MAP} has ${mapped.size} entries. Re-run to retry or to pick up new files.`);
    if (failed) return 1;
  }

  // Storage ledger (#stkjb t5): the copies are recorded here, not during --apply. Until now the app still serves the old
  // files, and the remap below renames their rows to the new ids, so rows added earlier would collide with it.
  if (GO_LIVE) {
    if (!newRoot) throw new Error("No root in the map: run --apply first.");
    const unmapped = [...folders, ...files].filter((x) => !mapped.has(x.id));
    if (unmapped.length) throw new Error(`${unmapped.length} item(s) are not copied yet (first: ${unmapped[0].path}). Run --apply again, then --go-live straight after.`);
    const pairs = pairsFor();
    if (!pairs.length) throw new Error("No id pairs to write; refusing rather than flipping the account with nothing remapped.");
    console.log(`Remapping ${pairs.length} id pair(s).`);
    await confirm("go-live");
    const cols = await query(`select c.table_name t, c.column_name c from information_schema.columns c join information_schema.tables x using (table_schema, table_name)
      where c.table_schema='public' and x.table_type='BASE TABLE' and c.data_type='text' and c.column_name ~ 'drive_(file|folder)_id$' order by 1,2`);
    const m = `(values ${pairs.map(([a, b]) => `(${lit(a)},${lit(b)})`).join(",")}) as m(f,t)`;
    const encId = lit(platId), encSecret = lit(await encryptSecret(platSecret, env.DRIVE_CREDENTIALS_KEY)), encRefresh = lit(await encryptSecret(platRefresh, env.DRIVE_CREDENTIALS_KEY));
    // One request: the ids, the root and the account change together, so no read sees half of it.
    const sql = `select set_config('app.deceased_lock_bypass','on',true);
      ${cols.map(({ t, c }) => `update public."${t}" x set "${c}" = m.t from ${m} where x."${c}" = m.f;`).join("\n")}
      ${ledgerUpsertSql(shelter.id, files.map((f) => ({ id: mapped.get(f.id), size: f.size })))}
      update public.shelters set drive_root_folder_id = ${lit(newRoot)}, uses_platform_storage = true where id = ${lit(shelter.id)};
      insert into public.shelter_drive_credentials (shelter_id, oauth_client_id, oauth_client_secret_enc, refresh_token_enc, drive_account_email, staged, updated_at)
        values (${lit(shelter.id)}, ${encId}, ${encSecret}, ${encRefresh}, ${lit(newWho)}, false, now())
        on conflict (shelter_id) do update set oauth_client_id = excluded.oauth_client_id, oauth_client_secret_enc = excluded.oauth_client_secret_enc,
          refresh_token_enc = excluded.refresh_token_enc, drive_account_email = excluded.drive_account_email, staged = false, created_at = now(), updated_at = now();`;
    await query(sql);
    const [after] = await query(`select c.staged, c.drive_account_email, s.drive_root_folder_id = ${lit(newRoot)} as root_set
      from public.shelters s join public.shelter_drive_credentials c on c.shelter_id = s.id where s.id = ${lit(shelter.id)}`);
    console.log(`LIVE: ${cols.length} id columns remapped; account=${after.drive_account_email}, staged=${after.staged}, root set=${after.root_set}.`);
    if (after.staged || !after.root_set || (after.drive_account_email ?? "").toLowerCase() !== newWho.toLowerCase()) return 1;
  }
  return 0;
}

await exitWith(await main().catch((e) => { console.error(e.message); return 1; }));
