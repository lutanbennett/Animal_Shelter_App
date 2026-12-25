import type { DriveClient } from "@/lib/google/drive";

/** The shape of a Drive file id. Anything else is refused before Drive is asked. */
export const DRIVE_FILE_ID = /^[A-Za-z0-9_-]{10,100}$/;

/**
 * CR-03 / CR-50: "is this the file I just uploaded, in our folder?" An id that arrives from the browser is trusted only if
 * it is a well-formed id, is not a folder, and its parent is `folderId` (depth 0) or a folder whose own parent is `folderId`
 * (depth 1: the Uploads/<yyyy-mm> case). `imageOnly` also refuses anything that is not a picture. Any Drive error is a refusal.
 */
export async function fileIsInFolder(
  drive: Pick<DriveClient, "getFile">,
  fileId: string,
  folderId: string,
  opts: { depth?: 0 | 1; imageOnly?: boolean } = {},
): Promise<boolean> {
  if (!DRIVE_FILE_ID.test(fileId)) return false;
  try {
    const f = await drive.getFile(fileId, "id, mimeType, parents, trashed");
    const mime = f.mimeType ?? "";
    if (mime === "application/vnd.google-apps.folder") return false;
    if (opts.imageOnly && !mime.startsWith("image/")) return false;
    const parents = f.parents ?? [];
    if (parents.includes(folderId)) return true;
    if ((opts.depth ?? 0) === 1) {
      for (const p of parents) {
        const pf = await drive.getFile(p, "id, parents");
        if ((pf.parents ?? []).includes(folderId)) return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}
