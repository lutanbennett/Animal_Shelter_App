/**
 * The folder, in the PLATFORM's Drive, that holds one shelter's files while its own Drive is disconnected (#emhld, table 0561).
 * Nothing calls this yet (t2 will). Its parts are passed in, so it has no I/O of its own and no way to reach a shelter's Drive:
 * the caller passes getPlatformDriveClient() and platformFolderId(). Two arrivals at once may each make a folder; `saveIfUnset`
 * keeps the first and returns it, leaving an empty stray.
 */

export type HoldingFolderDeps = {
  /** drive_holding.holding_folder_id for this shelter, or null. */
  read: () => Promise<string | null>;
  createFolder: (name: string, parentId: string) => Promise<{ id: string }>;
  /** Records the id only if none is recorded; returns the one now recorded. */
  saveIfUnset: (folderId: string) => Promise<string>;
};

export const holdingFolderName = (shelterKey: string) => `Holding - ${shelterKey}`;

export async function ensureHoldingFolder(shelterKey: string, parentId: string, deps: HoldingFolderDeps): Promise<string> {
  const known = await deps.read();
  if (known) return known;
  const made = await deps.createFolder(holdingFolderName(shelterKey), parentId);
  return deps.saveIfUnset(made.id);
}
