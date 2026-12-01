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
