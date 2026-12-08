// Where the backups live, decided in one place. scripts/backup.mjs (uploads) and
// checkBackup() in src/lib/status/health.ts (looks) both call this, so the two
// cannot disagree about the rule; they can only be given different settings,
// and `source` says which setting each used so that shows up in logs and on the tile.
//
//   BACKUP_DRIVE_FOLDER_ID set          -> that folder, used as is ("explicit")
//   else GOOGLE_DRIVE_ROOT_FOLDER_ID    -> the folder named Backups under it ("root")
//   neither                             -> nothing ("none")
export function resolveBackupFolder(env) {
  const explicit = env.BACKUP_DRIVE_FOLDER_ID?.trim();
  if (explicit) return { source: "explicit", folderId: explicit, rootId: null };
  const rootId = env.GOOGLE_DRIVE_ROOT_FOLDER_ID?.trim();
  if (rootId) return { source: "root", folderId: null, rootId };
  return { source: "none", folderId: null, rootId: null };
}

/** One line saying which setting was used, for the backup log and the status tile. */
export function describeBackupFolder(r) {
  if (r.source === "explicit") return "BACKUP_DRIVE_FOLDER_ID (the folder named directly)";
  if (r.source === "root") return "the Backups folder under GOOGLE_DRIVE_ROOT_FOLDER_ID (BACKUP_DRIVE_FOLDER_ID is not set here)";
  return "no folder setting";
}

export const CREATE_FOLDER_FLAG = "--create-new-backups-folder";

/**
 * The "root" rule's folder. Found: its id. Missing: refused, unless the caller was told in so many
 * words. A folder made here is one no status tile or check has been told about (#bkwho).
 */
export async function findBackupsFolder(drive, rootId, { mayCreate = false, settingsFile = "the environment's file" } = {}) {
  const found = await drive.files.list({
    q: `'${rootId}' in parents and name = 'Backups' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
    fields: "files(id)",
  });
  if (found.data.files?.length) return { id: found.data.files[0].id, created: false };
  if (!mayCreate) {
    return {
      refusal:
        "Not uploaded. BACKUP_DRIVE_FOLDER_ID is not set, and this token sees no folder named Backups under GOOGLE_DRIVE_ROOT_FOLDER_ID.\n" +
        "A new folder is one that nothing monitors, so none was made.\n" +
        `If backups already exist: set BACKUP_DRIVE_FOLDER_ID in ${settingsFile} to the folder they are in.\n` +
        `Only for an environment's first ever backup: add ${CREATE_FOLDER_FLAG}, then set BACKUP_DRIVE_FOLDER_ID to the folder it makes, here and wherever System status runs.`,
    };
  }
  const made = await drive.files.create({
    requestBody: { name: "Backups", mimeType: "application/vnd.google-apps.folder", parents: [rootId] },
    fields: "id",
  });
  return { id: made.data.id, created: true };
}
