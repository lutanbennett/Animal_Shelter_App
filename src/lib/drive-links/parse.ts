/**
 * The Drive file id in what an admin pastes on the Drive links page: a share or folder link, or a bare id (#dlnkc t3).
 * A Drive URL carries the id, so pasting a link is the whole of "naming the right file". Null when there is none.
 */
const ID = /^[A-Za-z0-9_-]{10,200}$/;

export function parseDriveId(input: string): string | null {
  const s = input.trim();
  if (ID.test(s)) return s;
  let url: URL;
  try {
    url = new URL(s);
  } catch {
    return null;
  }
  if (!/(^|\.)google\.com$/.test(url.hostname)) return null;
  const inPath = /\/(?:d|folders)\/([A-Za-z0-9_-]+)/.exec(url.pathname)?.[1];
  const id = inPath ?? url.searchParams.get("id") ?? "";
  return ID.test(id) ? id : null;
}

export type RepointProblem = "trashed" | "google_native" | "needs_folder" | "needs_file";

/**
 * Why a file Drive knows cannot take a dead link's place, or null when it can. A Doc, Sheet or Form is refused: the Pi
 * mirror holds only a PDF of one (or nothing), so it could not be recovered as itself.
 */
export function repointProblem(column: string, file: { mimeType?: string; trashed?: boolean }): RepointProblem | null {
  if (file.trashed) return "trashed";
  const mime = file.mimeType ?? "";
  if (column.endsWith("drive_folder_id")) return mime === "application/vnd.google-apps.folder" ? null : "needs_folder";
  if (mime === "application/vnd.google-apps.folder") return "needs_file";
  return mime.startsWith("application/vnd.google-apps.") ? "google_native" : null;
}
