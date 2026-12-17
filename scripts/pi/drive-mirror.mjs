#!/usr/bin/env node
// Pull-only mirror of every shelter's Google Drive tree onto the Pi's encrypted USB partition.
//
//   node scripts/pi/drive-mirror.mjs [--env-file <path>] [--dest <dir>] [--status | --plan]
//
// --plan copies nothing and writes no state or status: per shelter, what a run would do and whether its Google token works.
// RULE, NOT AN ACCIDENT: this script NEVER writes to Drive. Every Drive call below is a
// GET (token refresh, list, download, export). No delete, rename, move, copy, create or
// metadata touch. Do not "improve" it. The mirror's value is surviving a mistake in Drive.
// The database is READ (service-role GETs) and written in ONE table: drive_mirror_gone, the list of files gone from
// Drive that this mirror still holds, which the Drive links page reads (#drvid, 0562). A failed upload is logged and
// does not fail the copy.
//
// A file that disappears from Drive (or is trashed) is KEPT here and logged to
// <dest>/_mirror/gone.log. An edited file is re-copied (by Drive id + modifiedTime).
// A renamed or moved file is copied to its new path; the old copy is kept, never removed.
// Layout: <dest>/<shelters.key>/<Drive path>. State: <dest>/_mirror/state.json.
//
// EVERY SHELTER, ONE RUN (#mrmlt, docs/decisions/2026-11-29-drive-mirror-multi-shelter.md). The shelters and their
// Drive accounts are read from the database each run (shelters + shelter_drive_credentials, through the service-role
// key already in the env file) and each live row is decrypted with DRIVE_CREDENTIALS_KEY, the same rule the app uses
// (src/lib/google/shelter-drive-decide.ts). The fallback shelter (lanna) with no live row keeps GOOGLE_OAUTH_* and
// GOOGLE_DRIVE_ROOT_FOLDER_ID. So a shelter added tomorrow is picked up with no file changed on the Pi.
// A shelter that HAS a Drive connection but could not be copied (dead token, no folder, unreadable secret) is NAMED in
// the output and in status.json and fails the run. A shelter that never connected a Drive is listed as "not-connected"
// and does not fail it: there is nothing of its to copy.
// PLATFORM FILES (#shfil, docs/platform-files-registry.json): when PLATFORM_DRIVE_FOLDER_ID and the
// BACKUP_GOOGLE_OAUTH_* identity are both in the env file, that folder is pulled too, into <dest>/_platform,
// a sibling of the shelter folders and never inside one. docs/pi-hosting.md, "Drive mirror", has the restore steps.
import fs from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { plan, isWorthRetrying } from "./drive-export.mjs";
import { planIdentities } from "./drive-mirror-shelters.mjs";
import { measureDisk } from "./drive-mirror-disk.mjs";
import { goneRows, replaceGone } from "./drive-mirror-gone.mjs";
import { exitWith } from "../lib/exit.mjs";
import { decryptSecret } from "../../src/lib/google/drive-credentials-crypto.ts";

const arg = (n, d) => {
  const i = process.argv.indexOf(n);
  return i > -1 ? process.argv[i + 1] : d;
};
const DEST = arg("--dest", process.env.MIRROR_DEST || "/mnt/lanna-mirror");
const ENV_FILE = arg(
  "--env-file",
  process.env.MIRROR_ENV_FILE || ".env.deploy.production",
);
const META = path.join(DEST, "_mirror");
const STATE = path.join(META, "state.json");
const STATUS = path.join(META, "status.json");
const GONE = path.join(META, "gone.log");
const API = "https://www.googleapis.com/drive/v3/files";

if (process.argv.includes("--status")) {
  console.log(
    fs.existsSync(STATUS) ? fs.readFileSync(STATUS, "utf8") : "no run yet",
  );
  process.exit(0);
}
// --shelter used to name the output FOLDER only, never the account, so it read as multi-shelter and was not (#mrmlt).
if (process.argv.includes("--shelter")) {
  console.error(
    "drive-mirror: --shelter is gone: every shelter is read from the database and mirrored into its own folder.",
  );
  process.exit(1);
}

const env = {};
for (const l of fs.readFileSync(ENV_FILE, "utf8").split(/\r?\n/)) {
  const m = l.match(/^([A-Z_0-9]+)=(.*)$/);
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) {
  if (!env[k]) {
    console.error(`drive-mirror: ${k} missing in ${ENV_FILE}`);
    process.exit(1);
  }
}

// The destination must exist already: an unmounted encrypted drive must never be
// "created" as a plain folder on the NVMe.
if (!fs.existsSync(DEST)) {
  console.error(
    `drive-mirror: ${DEST} missing (is the encrypted drive unlocked and mounted?)`,
  );
  process.exit(1);
}
fs.mkdirSync(META, { recursive: true });
const started = new Date().toISOString();

// The identity the walk in progress uses: { base, creds: { id, secret, refresh } }.
let ident = null;
async function token() {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: ident.creds.id,
      client_secret: ident.creds.secret,
      refresh_token: ident.creds.refresh,
      grant_type: "refresh_token",
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token)
    throw new Error(
      `could not get a Drive access token${j.error ? ` (${j.error})` : ""}: this account's Google connection may be dead`,
    );
  return j.access_token;
}
let tok = "";
const get = async (url) => {
  for (let a = 0; a < 4; a++) {
    const r = await fetch(url, { headers: { Authorization: `Bearer ${tok}` } }); // GET only
    if (r.status === 401) {
      tok = await token();
      continue;
    }
    if (r.status === 429 || r.status >= 500) {
      await new Promise((s) => setTimeout(s, 2000 * (a + 1)));
      continue;
    }
    return r;
  }
  throw new Error(`Drive kept failing: ${String(url).split("?")[0]}`);
};
const safe = (n) =>
  n.replace(/[<>:"\\|?*\x00-\x1f/]/g, "_").replace(/^\.+$/, "_");

const state = fs.existsSync(STATE)
  ? JSON.parse(fs.readFileSync(STATE, "utf8"))
  : {};
const seen = new Set();
const zero = () => ({
  new: 0,
  changed: 0,
  same: 0,
  gone: 0,
  failed: 0,
  skipped: 0,
});
let counts = zero();

async function list(id) {
  const out = [];
  let pt = "";
  do {
    const u = new URL(API);
    u.search = new URLSearchParams({
      q: `'${id}' in parents and trashed=false`,
      fields: "nextPageToken,files(id,name,mimeType,modifiedTime)",
      pageSize: "1000",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
      ...(pt ? { pageToken: pt } : {}),
    });
    const r = await get(u);
    if (!r.ok) throw new Error(`list ${id}: HTTP ${r.status}`);
    const j = await r.json();
    out.push(...j.files);
    pt = j.nextPageToken;
  } while (pt);
  return out;
}

async function copyFile(f, target, how) {
  const url =
    how === "export"
      ? `${API}/${f.id}/export?mimeType=application%2Fpdf`
      : `${API}/${f.id}?alt=media&supportsAllDrives=true`;
  const r = await get(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const full = path.join(DEST, ident.base, target);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  const tmp = full + ".part";
  try {
    await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(tmp));
  } catch (e) {
    // A half-written .part is not a copy. Leave nothing behind for the retry to trip on.
    fs.rmSync(tmp, { force: true });
    throw e;
  }
  fs.renameSync(tmp, full);
}

// Drive's busy and outage codes are retried inside get(); this is for what gets past it —
// a connection dropped mid-body, which arrives as a bare `terminated` and used to fail the
// whole run over one photo. A 4xx is final and is not retried.
async function copyWithRetry(f, target, how) {
  for (let a = 0; ; a++) {
    try {
      return await copyFile(f, target, how);
    } catch (e) {
      if (a >= 2 || !isWorthRetrying(e.message)) throw e;
      console.error(
        `drive-mirror: ${ident.base}/${target}: ${e.message} — retrying (${a + 1} of 2)`,
      );
      await new Promise((s) => setTimeout(s, 2000 * (a + 1)));
    }
  }
}

async function walk(id, rel) {
  for (const f of await list(id)) {
    const here = path.join(rel, safe(f.name));
    const how = plan(f.mimeType);
    if (how === "folder") {
      await walk(f.id, here);
      continue;
    }
    seen.add(f.id);
    if (how === "shortcut") {
      counts.skipped++;
      continue;
    }
    if (how === "unexportable") {
      // Drive has no file behind a Form, a Site or a Jamboard, so there is nothing to copy
      // and no retry that would help. Named every run rather than silenced: this is the only
      // place anyone learns that something in Drive is not in the mirror.
      counts.skipped++;
      console.error(
        `drive-mirror: ${ident.base}/${here}: skipped, ${f.mimeType} cannot be exported`,
      );
      continue;
    }
    const want = how === "export" ? here + ".pdf" : here;
    const prev = state[f.id];
    // An entry from before #mrmlt has no base; it was written by the shelter or platform walk, so either may claim it.
    if (
      prev &&
      prev.modifiedTime === f.modifiedTime &&
      prev.path === want &&
      !prev.gone &&
      (prev.base ?? ident.base) === ident.base
    ) {
      prev.base = ident.base;
      counts.same++;
      continue;
    }
    try {
      await copyWithRetry(f, want, how);
      counts[prev ? "changed" : "new"]++;
      state[f.id] = {
        base: ident.base,
        path: want,
        modifiedTime: f.modifiedTime,
      };
    } catch (e) {
      counts.failed++;
      console.error(`drive-mirror: ${ident.base}/${want}: ${e.message}`);
    }
  }
}

async function reportGone() {
  try {
    const ids = new Map((await rest("shelters", "id,key")).map((s) => [s.key, s.id]));
    const rows = goneRows(state, ids, started);
    await replaceGone(rows, started, async (method, query, body) => {
      const r = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/drive_mirror_gone${query}`, {
        method,
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
    });
    console.log(`drive-mirror: told the app about ${rows.length} file(s) gone from Drive and still here`);
  } catch (e) {
    console.error(`drive-mirror: could not send the gone list to the app: ${e.message}`);
  }
}

// Read-only: the shelters, and their stored Drive connections.
async function rest(table, select, filter = "") {
  const r = await fetch(
    `${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/${table}?select=${select}${filter}`,
    {
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    },
  );
  if (!r.ok)
    throw new Error(
      `could not read ${table} from the database: HTTP ${r.status}`,
    );
  return r.json();
}

const planned = () =>
  (async () =>
    planIdentities({
      // OPEN shelters only (#offbd). A closed (archived) shelter is not walked: its Drive is its own account and we stop
      // reading it the moment it closes, as every Worker job does (docs/decisions/2026-11-21-closed-shelter-jobs.md). Before
      // this, a shelter that left and revoked our access made the whole mirror fail and raised a driveMirror:<key> alert
      // every night. Its copy already on the Pi is kept: the gone-pass judges only walks that completed this run.
      shelters: await rest("shelters", "id,key,drive_root_folder_id,uses_environment_google", "&archived_at=is.null"),
      rows: await rest(
        "shelter_drive_credentials",
        "shelter_id,oauth_client_id,oauth_client_secret_enc,refresh_token_enc,staged",
      ),
      env,
      decrypt: (v) => decryptSecret(v, env.DRIVE_CREDENTIALS_KEY),
    }))();

if (process.argv.includes("--plan")) {
  // Copies nothing and writes no state or status: says, per shelter, what a run would do and whether its token works.
  for (const it of await planned()) {
    let note = it.detail ?? "";
    if (it.result === "walk") {
      ident = it;
      try {
        tok = await token();
        note = `token ok, folder ${it.root.slice(0, 6)}…`;
      } catch (e) {
        note = `WOULD FAIL: ${e.message}`;
      }
    }
    console.log(`drive-mirror --plan ${it.base}: ${it.result}: ${note}`);
  }
  await exitWith(0);
} else {
  await mirror();
}

async function mirror() {
  const prevStatus = fs.existsSync(STATUS)
    ? (() => {
        try {
          return JSON.parse(fs.readFileSync(STATUS, "utf8"));
        } catch {
          return {};
        }
      })()
    : {};
  const prevShelters = prevStatus.shelters ?? {};
  const shelters = {}; // base -> { result, lastAttempt, lastSuccess, detail, counts }
  const total = zero();
  let fatal = "";
  const completed = new Set(); // bases whose walk finished, so their missing files may be judged gone

  try {
    const identities = await planned();
    for (const it of identities) {
      const prevOne = prevShelters[it.base] ?? {};
      if (it.result === "not-connected") {
        shelters[it.base] = {
          result: "not-connected",
          lastAttempt: started,
          lastSuccess: prevOne.lastSuccess ?? null,
          detail: it.detail,
        };
        continue;
      }
      if (it.result === "failed") {
        shelters[it.base] = {
          result: "failed",
          lastAttempt: started,
          lastSuccess: prevOne.lastSuccess ?? null,
          detail: it.detail,
        };
        console.error(`drive-mirror: ${it.base}: NOT COPIED: ${it.detail}`);
        continue;
      }
      ident = it;
      counts = zero();
      let why = "";
      try {
        tok = await token();
        await walk(it.root, "");
        completed.add(it.base);
      } catch (e) {
        why = e.message;
        console.error(`drive-mirror: ${it.base}: NOT COPIED: ${why}`);
      }
      const good = !why && counts.failed === 0;
      shelters[it.base] = {
        result: good ? "ok" : "failed",
        lastAttempt: started,
        lastSuccess: good
          ? new Date().toISOString()
          : (prevOne.lastSuccess ?? null),
        detail: why || JSON.stringify(counts),
        counts,
      };
      for (const k of Object.keys(total)) total[k] += counts[k];
    }
  } catch (e) {
    fatal = e.message;
  }

  if (!fatal) {
    // Only for walks that completed: in state but not seen means gone from Drive. Keep it, log it once.
    // An entry with no base (from before #mrmlt) is judged only when every walk completed.
    const everyWalkDone = Object.values(shelters).every(
      (s) => s.result !== "failed",
    );
    for (const [id, s] of Object.entries(state)) {
      const judged = s.base ? completed.has(s.base) : everyWalkDone;
      if (judged && !seen.has(id) && !s.gone) {
        s.gone = started;
        total.gone++;
        if (shelters[s.base]?.counts) shelters[s.base].counts.gone++;
        fs.appendFileSync(
          GONE,
          `${started}\t${id}\t${s.base ?? ""}\t${s.path}\n`,
        );
      }
    }
  }
  fs.writeFileSync(STATE + ".tmp", JSON.stringify(state));
  fs.renameSync(STATE + ".tmp", STATE);

  await reportGone();

  const notCovered = Object.entries(shelters)
    .filter(([, s]) => s.result === "failed")
    .map(([b, s]) => `${b}: ${s.detail}`);
  const ok = !fatal && notCovered.length === 0;
  const detail =
    fatal ||
    (notCovered.length
      ? `not copied: ${notCovered.join("; ")}`
      : JSON.stringify(total));
  // Size and room left (#pigrw), measured on every run, failed ones too. A run that measures nothing keeps the history.
  const disk = measureDisk(DEST, prevStatus.disk) ?? prevStatus.disk ?? null;
  // Top-level fields keep their meaning for src/lib/status/pi-jobs.ts: lastSuccess is the last run that copied EVERY
  // connected shelter, so one dead shelter ages the tile to red rather than hiding behind the others' success.
  fs.writeFileSync(
    STATUS,
    JSON.stringify({
      lastAttempt: started,
      lastSuccess: ok
        ? new Date().toISOString()
        : (prevStatus.lastSuccess ?? ""),
      result: ok ? "ok" : "failed",
      detail,
      counts: total,
      shelters,
      disk,
    }) + "\n",
  );
  for (const [b, s] of Object.entries(shelters))
    console.log(
      `drive-mirror ${b}: ${s.result}${s.result === "ok" ? "" : `: ${s.detail}`}`,
    );
  console.log(`drive-mirror ${ok ? "ok" : "FAILED"}: ${detail}`);
  await exitWith(ok ? 0 : 1);
}
