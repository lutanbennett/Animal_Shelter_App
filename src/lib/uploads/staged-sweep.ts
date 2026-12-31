import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { driveRootFolderId } from "@/lib/shelter-settings";
import { getDriveClient } from "@/lib/google/drive";
import { subrequestsLeft } from "@/lib/subrequest-budget";
import { readAllPaged } from "./paged-read";
import { classifyStaged, findStagedFolder, MIN_AGE_DAYS, STAGED_FOLDER_NAME } from "../../../scripts/lib/staged-orphans.mjs";

/**
 * The staged-upload sweep (#stgor): files in Temp/Uploads/<yyyy-mm> (UPLOADS_PATH) that no document_uploads row points at, older than MIN_AGE_DAYS.
 * The rule is scripts/lib/staged-orphans.mjs, shared with scripts/report-staged-orphans.mjs, so the two cannot disagree.
 * REPORTS BY DEFAULT. A file is removed only when `remove` is true, and then only to Drive's trash (restorable for 30 days).
 * Runs with no request scope (the Worker cron), so it acts on the environment's Drive: the shelter flagged uses_environment_google.
 * docs/decisions/2026-12-06-staged-orphan-sweep.md
 */
const FOLDER = "application/vnd.google-apps.folder";
/** The fixed reads: the token, Temp, Uploads, the month folders. Each month adds one more list; each removal one more call. */
const FIXED_SUBREQUESTS = 5;

export type StagedSweepResult = {
  mode: "report" | "remove";
  scanned: number;
  referenced: number;
  young: number;
  orphans: { id: string; name: string; folder: string; ageDays: number }[];
  removed: number;
  note?: string;
  /** Set when files have been staged and the folder cannot be found: the route answers it as a failure (#stgor). */
  fault?: string;
};

export async function runStagedSweep(remove: boolean, now: number = Date.now()): Promise<StagedSweepResult> {
  const out: StagedSweepResult = { mode: remove ? "remove" : "report", scanned: 0, referenced: 0, young: 0, orphans: [], removed: 0 };
  if (subrequestsLeft() < FIXED_SUBREQUESTS + 2) return { ...out, note: `stood aside, too little subrequest budget (${subrequestsLeft()})` };
  const root = await driveRootFolderId();
  if (!root) return { ...out, note: "no Drive root configured" };
  const drive = getDriveClient();
  const uploadsId = await findStagedFolder((q) => drive.listFiles({ q, fields: "files(id)" }), root);
  if (!uploadsId) {
    const note = `no ${STAGED_FOLDER_NAME} folder`;
    // Nothing ever staged means no folder yet, which is fine; a row means it was there and is not now.
    const { data: staged, error } = await createAdminClient().from("document_uploads").select("id").limit(1);
    if (error) throw new Error(error.message);
    return staged?.length ? { ...out, note, fault: `${note} in Drive, though files have been uploaded: the clean-up of unfinished uploads is checking nothing` } : { ...out, note };
  }
  const months = await drive.listFiles({ q: `'${uploadsId}' in parents and mimeType = '${FOLDER}' and trashed = false`, fields: "files(id,name)", pageSize: 1000 });
  // Oldest months first: that is where orphans are. If the budget cannot cover every month, the rest wait for tomorrow, and the note says so.
  months.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const files: { id: string; name?: string; createdTime?: string; folder?: string }[] = [];
  let skippedMonths = 0;
  for (const m of months) {
    // Keep enough for the database read and, when removing, a few removals.
    if (subrequestsLeft() < 3) { skippedMonths++; continue; }
    for (const f of await drive.listFiles({ q: `'${m.id}' in parents and mimeType != '${FOLDER}' and trashed = false`, fields: "files(id,name,createdTime)", pageSize: 1000 })) {
      files.push({ id: f.id, name: f.name, createdTime: f.createdTime, folder: m.name });
    }
  }
  // Every row counts as a reference, discarded ones included; across all shelters, which can only keep more files, never fewer.
  // Paged: the API returns at most 1,000 rows a request, so one read would hide the rest and bin files still waiting (CR-20).
  // A failed page throws, so a short list can never reach the classifier.
  const data = await readAllPaged<{ drive_file_id: string }>((from, to) =>
    createAdminClient().from("document_uploads").select("drive_file_id").order("id", { ascending: true }).range(from, to));
  const r = classifyStaged(files, (data ?? []).map((x) => x.drive_file_id as string), now, MIN_AGE_DAYS);
  out.scanned = files.length;
  out.referenced = r.referenced;
  out.young = r.young;
  out.orphans = r.orphans as StagedSweepResult["orphans"];
  const notes: string[] = [];
  if (skippedMonths) notes.push(`${skippedMonths} month folder(s) not listed for budget`);
  if (remove) {
    for (const o of out.orphans) {
      if (subrequestsLeft() < 1) { notes.push(`${out.orphans.length - out.removed} orphan(s) left for the next run (budget)`); break; }
      try { await drive.trashFile(o.id); out.removed++; } catch (e) { notes.push(`trash ${o.id} failed: ${(e as Error).message}`); }
    }
  }
  if (notes.length) out.note = notes.join("; ");
  return out;
}
