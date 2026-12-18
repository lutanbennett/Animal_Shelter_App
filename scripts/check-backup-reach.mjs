// Can the backup token in hand REACH the folder it is pointed at? (#bktok)
// Run: node scripts/check-backup-reach.mjs [--env production|uat|test]
//
// check-backup-folder.mjs is offline: it pins the RULE for choosing a folder.
// This one asks Google, with the configured BACKUP_GOOGLE_OAUTH_* token. It is
// READ-ONLY (files.get and files.list), and is deliberately not in CI or gates.
// Two answers are kept apart: does the id resolve, and are dumps arriving there.
// A third (#bkwho): does a dump this token can see sit anywhere else.
//
// Exit 0: everything that could be checked is fine (NOT CHECKED is not a failure).
// Exit 1: a configured folder cannot be reached with the configured token, a
//         production dump sits outside it, or
//         production's folder has had no new dump for STALE_HOURS.
// docs/decisions/2026-12-07-backup-folder-reach-check.md
import { existsSync } from "node:fs";
import { google } from "googleapis";
import { resolveBackupFolder } from "./lib/backup-folder.mjs";
import { dumpTime } from "./lib/backup-prune.mjs";
import { ENVIRONMENTS, envFile, loadEnv } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { r2Config, r2List } from "./lib/r2.mjs";

const STALE_HOURS = 48; // nightly job; one missed night is not an alarm
const FOLDER = "application/vnd.google-apps.folder";
const CREDS = ["CLIENT_ID", "CLIENT_SECRET", "REFRESH_TOKEN"].map((k) => `BACKUP_GOOGLE_OAUTH_${k}`);

const i = process.argv.indexOf("--env");
const wanted = i < 0 ? ENVIRONMENTS : [process.argv[i + 1]];
if (wanted.some((e) => !ENVIRONMENTS.includes(e))) {
  console.error(`--env must be one of ${ENVIRONMENTS.join(", ")}.`);
  await exitWith(2);
} else {
  let failed = false;
  for (const name of wanted) {
    failed = (await checkEnv(name)) || failed;
    failed = (await checkR2(name)) || failed;
  }
  await exitWith(failed ? 1 : 0);
}

/** Returns true when this environment FAILS. */
async function checkEnv(name) {
  console.log(`\n== ${name}`);
  const notChecked = (why) => (console.log(`NOT CHECKED  ${why}`), false);
  if (name !== "test" && !existsSync(envFile(name))) return notChecked(`${envFile(name)} is not in this checkout.`);
  let env;
  try {
    env = loadEnv(name);
  } catch (e) {
    return notChecked(e.message);
  }
  const missing = CREDS.filter((k) => !env[k]);
  if (missing.length) return notChecked(`no backup token here (${missing.join(", ")} unset).`);
  const where = resolveBackupFolder(env);
  if (where.source === "none") return notChecked("no folder setting (BACKUP_DRIVE_FOLDER_ID and GOOGLE_DRIVE_ROOT_FOLDER_ID both unset).");

  const auth = new google.auth.OAuth2(env[CREDS[0]], env[CREDS[1]]);
  auth.setCredentials({ refresh_token: env[CREDS[2]] });
  const drive = google.drive({ version: "v3", auth });

  try {
    const about = await drive.about.get({ fields: "user(emailAddress)" });
    console.log(`Token acts as: ${about.data.user?.emailAddress ?? "unknown"}`);

    let id = where.folderId;
    if (!id) {
      console.log(`BACKUP_DRIVE_FOLDER_ID is unset; looking for "Backups" under GOOGLE_DRIVE_ROOT_FOLDER_ID ${where.rootId}.`);
      const found = await drive.files.list({
        q: `'${where.rootId.replace(/'/g, "")}' in parents and name = 'Backups' and mimeType = '${FOLDER}' and trashed = false`,
        fields: "files(id)",
      });
      id = found.data.files?.[0]?.id;
      if (!id) {
        console.log("FAIL  No Backups folder under that root is visible to this token. The setting is wrong or incomplete here.");
        await listCandidates(drive, name);
        return true;
      }
    }

    const folder = await get(drive, id);
    if (!folder) {
      console.log(`FAIL  WRONG FOLDER ID: ${id} is not a folder this account can see (404).`);
      console.log("      This says the setting on THIS machine is wrong. It does not say backups have stopped:");
      console.log("      the machine that runs the job has its own setting. What the account does hold is below.");
      await listCandidates(drive, name);
      return true;
    }
    if (folder.mimeType !== FOLDER || folder.trashed) {
      console.log(`FAIL  ${id} resolves to "${folder.name}", which is ${folder.trashed ? "in the trash" : "not a folder"}.`);
      await listCandidates(drive, name);
      return true;
    }
    console.log(`PASS  folder id ${id} resolves: "${folder.name}", at ${await pathOf(drive, folder)}, created ${folder.createdTime.slice(0, 10)}.`);

    const strays = await strayDumps(drive, id, name);
    const strayFail = strays.length > 0 && name === "production";
    if (strays.length) {
      console.log(`${strayFail ? "FAIL" : "NOTE"}  ${strays.length} ${name} dump(s) sit OUTSIDE that folder, where nothing monitors or prunes them:`);
      for (const [parent, files] of Map.groupBy(strays, (f) => f.parents?.[0] ?? "")) {
        const p = parent ? await get(drive, parent) : null;
        const at = p ? `${await pathOf(drive, p)} / ${p.name}` : "(folder not visible)";
        console.log(`        ${files.length} in ${at} (id ${parent || "none"}), first created ${files.map((f) => f.createdTime).sort()[0]}`);
      }
    }

    const dumps = await dumpsIn(drive, id, name);
    if (!dumps.length) {
      console.log(`${name === "production" ? "FAIL" : "NOTE"}  no ${name} dump in that folder.`);
      if (name === "production") await listCandidates(drive, name);
      return name === "production";
    }
    const newest = dumps[0];
    const hours = Math.round((Date.now() - Date.parse(newest.createdTime)) / 3_600_000);
    const stale = hours > STALE_HOURS;
    const verdict = !stale ? "PASS" : name === "production" ? "FAIL" : "NOTE";
    console.log(`${verdict}  ${dumps.length} ${name} dump(s); newest ${newest.name}, uploaded ${newest.createdTime} (${hours} h ago).`);
    return verdict === "FAIL" || strayFail;
  } catch (e) {
    const status = e?.response?.status;
    if (e?.response?.data?.error === "invalid_grant") {
      console.log("FAIL  Google refused the backup token (invalid_grant), so the folder cannot be reached from here.");
      return true;
    }
    if (!status) return notChecked(`could not reach Google: ${e.message}`);
    console.log(`FAIL  Google answered ${status}: ${e.message}`);
    return true;
  }
}

/** The same question of the Cloudflare R2 bucket (list only). */
async function checkR2(name) {
  const notChecked = (why) => (console.log(`NOT CHECKED  R2: ${why}`), false);
  if (name !== "test" && !existsSync(envFile(name))) return notChecked(`${envFile(name)} is not in this checkout.`);
  try {
    const config = r2Config(loadEnv(name));
    if (!config) return notChecked("no BACKUP_R2_* settings here.");
    const names = (await r2List(config, `lannacare-${name}-`)).map((o) => o.key).filter((k) => dumpTime(k)).sort().reverse();
    const hours = names.length ? Math.round((Date.now() - dumpTime(names[0])) / 3_600_000) : null;
    const bad = hours === null || hours > STALE_HOURS;
    const verdict = !bad ? "PASS" : name === "production" ? "FAIL" : "NOTE";
    console.log(`${verdict}  R2 bucket ${config.bucket}: ` + (names.length ? `${names.length} ${name} dump(s); newest ${names[0]} (${hours} h ago).` : `no ${name} dump.`));
    return verdict === "FAIL";
  } catch (e) {
    console.log(`FAIL  R2: ${e.message}`);
    return true;
  }
}

/** The file's metadata, or null on 404. */
async function get(drive, fileId) {
  try {
    return (await drive.files.get({ fileId, fields: "id, name, mimeType, trashed, createdTime, parents" })).data;
  } catch (e) {
    if (e?.response?.status === 404) return null;
    throw e;
  }
}

async function pathOf(drive, file) {
  const names = [];
  let parent = file.parents?.[0];
  while (parent && names.length < 12) {
    const p = await get(drive, parent);
    if (!p) break;
    names.unshift(p.name);
    parent = p.parents?.[0];
  }
  return names.length ? names.join(" / ") : "(parent not visible to this token)";
}

async function dumpsIn(drive, folderId, name) {
  const files = [];
  let pageToken;
  do {
    const { data } = await drive.files.list({
      q: `'${folderId.replace(/'/g, "")}' in parents and trashed = false`,
      fields: "nextPageToken, files(name, createdTime)",
      pageSize: 1000,
      pageToken,
    });
    files.push(...(data.files ?? []));
    pageToken = data.nextPageToken;
  } while (pageToken);
  // The timestamp is in the name; createdTime changes when a tree is copied.
  return files.filter((f) => f.name.startsWith(`lannacare-${name}-`) && f.name.includes(".dump")).sort((a, b) => b.name.localeCompare(a.name));
}

/** Every dump of this environment the token can see that is not in the configured folder. */
async function strayDumps(drive, folderId, name) {
  const files = [];
  let pageToken;
  do {
    const { data } = await drive.files.list({
      q: `name contains 'lannacare-${name}-' and trashed = false`,
      fields: "nextPageToken, files(name, createdTime, parents)",
      pageSize: 1000,
      pageToken,
    });
    files.push(...(data.files ?? []));
    pageToken = data.nextPageToken;
  } while (pageToken);
  return files.filter((f) => f.name.startsWith(`lannacare-${name}-`) && f.name.includes(".dump") && !f.parents?.includes(folderId));
}

/** Names are not identity: show every "Backups" folder with its id, place and contents. */
async function listCandidates(drive, name) {
  const { data } = await drive.files.list({
    q: `name = 'Backups' and mimeType = '${FOLDER}' and trashed = false`,
    fields: "files(id, name, createdTime, parents)",
    pageSize: 100,
  });
  const folders = data.files ?? [];
  console.log(`      Folders named "Backups" this token can see: ${folders.length}`);
  for (const f of folders) {
    const dumps = await dumpsIn(drive, f.id, name);
    const range = dumps.length ? `, ${dumps.at(-1).name} to ${dumps[0].name}` : "";
    console.log(`        ${f.id}  at ${await pathOf(drive, f)}, created ${f.createdTime.slice(0, 10)}: ${dumps.length} ${name} dump(s)${range}`);
  }
}
