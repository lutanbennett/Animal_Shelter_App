// The production guards for scripts/drive-move-to-shelter-account.mjs (#rqv5c).
// docs/decisions/2026-12-01-drive-move-production-path.md says why each one is the shape it is.
//
// Pure apart from the file read in checkBackupFile, so scripts/drive-move-guards.test.mjs pins every refusal.
import { closeSync, openSync, readSync, statSync } from "node:fs";
import { basename } from "node:path";

/** The environment the --env name must resolve to by src/lib/app-env.ts. A mismatch is a wrong env file, and is refused. */
export const EXPECTED_APP_ENV = { test: "dev", uat: "uat", production: "production" };

/** A backup older than this is not "fresh": the shelter writes records all day, so a day-old dump would lose a day. */
export const BACKUP_MAX_AGE_HOURS = 6;

/** "Is the --env name and the database it reached the same environment?" Returns an error sentence or null. */
export function checkEnvironment(envName, appEnv, ref) {
  const want = EXPECTED_APP_ENV[envName];
  if (!want) return `--env must be test, uat or production (got ${envName}).`;
  if (appEnv !== want) return `Refusing: --env ${envName} reached project ${ref}, which src/lib/app-env.ts says is "${appEnv}", not "${want}". The env file is wrong; nothing was read or written.`;
  return null;
}

/**
 * "Is there somewhere to move the files TO?" Production has no shelter_drive_credentials row until the Director presses
 * Connect, and the script must say so rather than copy anywhere else. Returns an error sentence or null.
 */
export function checkDestination(row, { hasKey }) {
  if (!row.refresh_token_enc) {
    return "There is nowhere to move the files to yet. The shelter's own Google account has not been connected: the Director signs in "
      + "to the app, opens Settings, and presses Connect beside Google Drive, using the shelter's own Google account. Run this again after that. "
      + "Nothing was copied, and nothing will ever be copied into the foundation's own Drive instead.";
  }
  if (!row.staged) return "The connection is already live (staged = false). Nothing to move; refusing so a live account is never re-pointed.";
  if (!hasKey) return "DRIVE_CREDENTIALS_KEY is not set for this environment, so the stored connection cannot be read. It must be the same key the live site uses (#83137). Nothing was copied.";
  return null;
}

/** "Are the old and new accounts really two different accounts?" Copying into the same account is the foundation's Drive by another name. */
export function checkAccounts(oldEmail, newEmail) {
  if (!oldEmail || !newEmail) return "Could not read which Google account is which; refusing rather than guessing.";
  if (oldEmail.toLowerCase() === newEmail.toLowerCase()) {
    return `The new connection is the SAME Google account as the old one (${newEmail}). That would move nothing anywhere; the Director must connect the shelter's own account.`;
  }
  return null;
}

/**
 * "Is there a fresh, real, production backup on this computer?" The path is a dump made by
 * `backup.mjs --env production --local <folder>`: lannacare-production-<timestamp>.dump.age, age-encrypted, not empty,
 * and made within BACKUP_MAX_AGE_HOURS by BOTH its name and its file time. Returns an error sentence or null.
 */
export function checkBackupFile(path, now = new Date(), stat = statSync, head = readHead) {
  if (!path) return "A production write needs --backup <file>: a backup made in the last " + BACKUP_MAX_AGE_HOURS + " hours with backup.mjs --env production --local <folder>. See docs/drive-move-production-run.md, step 2.";
  const name = basename(path);
  const m = /^lannacare-production-(\d{4}-\d{2}-\d{2})T(\d{2})(\d{2})Z\.dump\.age$/.exec(name);
  if (!m) return `${name} is not a production backup's name (lannacare-production-<time>.dump.age). Use the file backup.mjs --env production --local wrote.`;
  let s;
  try { s = stat(path); } catch { return `No file at ${path}.`; }
  if (!s.size) return `${name} is empty.`;
  if (head(path, 21) !== "age-encryption.org/v1") return `${name} is not an encrypted backup (it does not start with the age header).`;
  const named = new Date(`${m[1]}T${m[2]}:${m[3]}:00Z`);
  const limit = BACKUP_MAX_AGE_HOURS * 3600_000;
  const oldest = Math.max(now - named, now - s.mtime);
  if (oldest > limit) return `${name} is ${(oldest / 3600_000).toFixed(1)} hours old; a production move needs one made in the last ${BACKUP_MAX_AGE_HOURS} hours. Make a new one.`;
  if (named - now > 10 * 60_000) return `${name} is dated in the future; refusing.`;
  return null;
}

function readHead(path, n) {
  const fd = openSync(path, "r");
  try { const b = Buffer.alloc(n); const got = readSync(fd, b, 0, n, 0); return b.subarray(0, got).toString("latin1"); }
  finally { closeSync(fd); }
}

/**
 * The words a person must type to go ahead on production. Not a flag: a flag can be pasted, scripted or left in shell
 * history; this has to be read off the screen, and it names both accounts, so a typing person sees which way it goes.
 */
export function confirmationPhrase(step, shelterKey, newEmail) {
  return `${step === "go-live" ? "GO LIVE" : "COPY"} ${shelterKey} TO ${newEmail}`;
}

export function checkConfirmation(typed, phrase) {
  return (typed ?? "").trim() === phrase ? null : "That did not match, so nothing was done.";
}

/**
 * The folder names the PLATFORM writes under a shelter's root when it has been made to (#pdsit): "Product site" (the product site's
 * pictures, put there by the console until #pdsit) and "Home screen icons" (the icon library, until #shfil). A shelter's own tree is
 * not supposed to hold either; if one does, moving the tree moves a platform folder into the shelter's own Google account.
 * Matched at the top of the tree only, by name, because that is where both were ever created.
 */
export const PLATFORM_FOLDER_NAMES = ["Product site", "Home screen icons"];

/**
 * "Does the tree about to be moved contain a platform folder?" `folders` and `files` are the walk's records (path, parent, id), with the
 * source root's own id. Returns [{ path, files }] with every file below it counted, nested folders included. Empty means none.
 */
export function platformFoldersIn(rootId, folders, files) {
  const childrenOf = new Map();
  for (const f of folders) childrenOf.set(f.parent, [...(childrenOf.get(f.parent) ?? []), f.id]);
  const fileCount = new Map();
  for (const f of files) fileCount.set(f.parent, (fileCount.get(f.parent) ?? 0) + 1);
  const below = (id) => (fileCount.get(id) ?? 0) + (childrenOf.get(id) ?? []).reduce((n, c) => n + below(c), 0);
  return folders
    .filter((f) => f.parent === rootId && PLATFORM_FOLDER_NAMES.includes(f.name))
    .map((f) => ({ path: f.path, files: below(f.id) }));
}

/** The warning sentence for one platform folder found in a tree about to be moved. */
export function platformFolderWarning(p) {
  return `WARNING: the tree contains a PLATFORM folder, "${p.path}" (${p.files} file${p.files === 1 ? "" : "s"}). `
    + "Platform files are the platform's, not this shelter's: moving the tree would copy them into the shelter's own Google account, "
    + "and a product-site page that reads them would then depend on the shelter's Drive. Move them to the platform folder first "
    + "(scripts/platform-content-to-platform-folder.mjs), or leave them out on purpose and say so.";
}

/**
 * "Is this file a copy of the database?" (#mvdmp). By name: backup.mjs writes lannacare-<env>-<time>.dump.age, and the
 * dumps from before encryption end .dump. Matching ".dump" wherever no letter follows it also catches a renamed twin
 * ("... .dump (1).age"). Not ".age" or the "lannacare-" prefix alone: the first is any encrypted file, and the second
 * would miss a dump somebody renamed.
 */
export function isDatabaseDump(name) {
  return /\.dump(?![a-z])/i.test(name);
}

const FOLDER = "application/vnd.google-apps.folder";
const NATIVE = /^application\/vnd\.google-apps\./;

/**
 * The walk both move scripts copy from, so there is one rule about what gets copied. `children(folderId)` returns every
 * untrashed child ({ id, name, mimeType, size }), all pages. Only `files` is ever copied: a database dump goes to
 * `dumps` and so is neither uploaded, counted against free space, nor waited for by --go-live. Nothing is written.
 *
 * SKIPPED, NOT REFUSED: a move is a long unattended run and a dump in the tree is no reason to stop copying the
 * shelter's files. There is no flag to carry one: backup.mjs is how a backup is put somewhere.
 */
export async function walkTree(children, rootId, rootName) {
  const folders = [], files = [], skipped = [], dumps = [];
  const go = async (id, path) => {
    for (const c of await children(id)) {
      const here = `${path}/${c.name}`;
      if (c.mimeType === FOLDER) { folders.push({ id: c.id, name: c.name, path: here, parent: id }); await go(c.id, here); }
      else if (isDatabaseDump(c.name)) dumps.push({ id: c.id, path: here });
      else if (NATIVE.test(c.mimeType)) skipped.push({ id: c.id, path: here, mime: c.mimeType });
      else files.push({ id: c.id, name: c.name, mime: c.mimeType, size: Number(c.size ?? 0), parent: id, path: here });
    }
  };
  await go(rootId, rootName);
  return { folders, files, skipped, dumps };
}

/** The loud lines for what was left behind: printed by the dry run, --apply and --go-live alike. */
export function dumpSkipLines(dumps) {
  if (!dumps.length) return [];
  return [
    `SKIPPED ${dumps.length} database dump${dumps.length === 1 ? "" : "s"}: NOT copied, left where ${dumps.length === 1 ? "it is" : "they are"}. A move carries the shelter's files, never the database.`,
    ...dumps.map((d) => `  skipped dump: ${d.path}`),
  ];
}
