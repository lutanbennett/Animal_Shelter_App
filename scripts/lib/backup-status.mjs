// The nightly backup's own status file (#bkloc; docs/decisions/2026-12-01-backup-writes-its-own-status.md).
//
// Same shape as the Pi's other two jobs (scripts/pi/drive-mirror.mjs, scripts/pi/spare-clone.sh):
// {lastAttempt, lastSuccess, result, detail}, read by src/lib/status/pi-jobs.ts. The backup adds what its
// tile shows: env, newest (the dump's name), newestAt and count (how many are kept in Drive).
//
// WHY A FILE: the System status tile used to find the newest backup by looking in Drive, which needs the app
// to be told the same Backups folder the job was told. The Pi's job is given BACKUP_DRIVE_FOLDER_ID; an app
// given only GOOGLE_DRIVE_ROOT_FOLDER_ID looks somewhere else and reports no backups while 13 exist. The job
// knows what it did, so it says so, and no second copy of a folder id has to be kept in step.
//
// A failed run keeps the last success (and its newest dump), so the tile ages it to red rather than forgetting.

import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/** Where the status goes: --status-file, else beside the --local-copy folder (~/backups/status.json on the Pi). */
export function backupStatusPath({ statusFile, copyDir }) {
  if (statusFile) return resolve(statusFile);
  if (copyDir) return join(dirname(resolve(copyDir)), "status.json");
  return null;
}

function previous(path) {
  try {
    const p = JSON.parse(readFileSync(path, "utf8"));
    return p && typeof p === "object" && !Array.isArray(p) ? p : {};
  } catch {
    return {};
  }
}

/**
 * The file's new contents. Pure apart from `prev`, so the tests pin it.
 * ok: { env, newest, count } from the confirmed upload. failed: { env, detail }.
 */
export function backupStatus(prev, run, now = new Date()) {
  const at = now.toISOString();
  if (run.result === "ok") {
    return {
      lastAttempt: run.startedAt ?? at,
      lastSuccess: at,
      result: "ok",
      detail: `${run.newest}, ${run.count} kept`,
      env: run.env,
      newest: run.newest,
      newestAt: at,
      count: run.count,
    };
  }
  return {
    lastAttempt: run.startedAt ?? at,
    lastSuccess: typeof prev.lastSuccess === "string" ? prev.lastSuccess : "",
    result: "failed",
    detail: String(run.detail ?? "failed").slice(0, 500),
    env: run.env,
    newest: prev.newest ?? null,
    newestAt: prev.newestAt ?? null,
    count: typeof prev.count === "number" ? prev.count : null,
  };
}

/** Write it atomically. Never throws: a status file that cannot be written must not fail a good backup. */
export function writeBackupStatus(path, run, now = new Date()) {
  if (!path) return;
  try {
    mkdirSync(dirname(path), { recursive: true });
    const body = JSON.stringify(backupStatus(previous(path), run, now)) + "\n";
    writeFileSync(path + ".tmp", body, { mode: 0o644 });
    renameSync(path + ".tmp", path);
  } catch (e) {
    console.warn(`WARNING: could not write the backup status file ${path}: ${e.message}`);
  }
}
