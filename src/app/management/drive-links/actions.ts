"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { getT } from "@/lib/i18n/get-t";
import { dbRefusal } from "@/lib/db-refusal";
import type { ActionResult } from "@/lib/action-result";
import { DriveApiError, getDriveClient } from "@/lib/google/drive";
import { parseDriveId, repointProblem } from "@/lib/drive-links/parse";

/** Deletes the size-ledger rows the last check found dead. Asks files.dead_links at edit, as clear_dead_drive_sizes() does (0555). */
export async function clearDeadSizes(): Promise<ActionResult> {
  const { t } = await getT();
  const perms = await loadPermissions();
  if (!perms || !can(perms, "files.dead_links", "edit")) return { ok: false, error: t.refusals["drive_links.not_allowed"]() };
  const supabase = await createClient();
  const { error } = await supabase.rpc("clear_dead_drive_sizes");
  if (error) return dbRefusal("clearDeadSizes", error, t);
  revalidatePath("/management/drive-links");
  return { ok: true };
}

/** The login may resolve a dead link: files.dead_links at edit, as both functions in 0562 ask. */
async function allowed() {
  const perms = await loadPermissions();
  return perms !== null && can(perms, "files.dead_links", "edit");
}

/**
 * Point a dead link at another file. Drive is asked about the new file first (with this shelter's account), which the
 * database cannot do: a file that is not there, is in the bin, or is a Google Doc, Sheet or Form is refused.
 */
export async function repointDeadLink(deadId: string, pasted: string): Promise<ActionResult> {
  const { t } = await getT();
  const x = t.driveLinks.errors;
  if (!(await allowed())) return { ok: false, error: t.refusals["drive_links.not_allowed"]() };
  const newId = parseDriveId(pasted);
  if (!newId) return { ok: false, error: t.refusals["drive_links.bad_id"]() };
  const supabase = await createClient();
  const { data: dead, error: readError } = await supabase.from("drive_dead_links").select("column_name").eq("id", deadId).maybeSingle();
  if (readError) return dbRefusal("repointDeadLink", readError, t);
  if (!dead) return { ok: false, error: t.refusals["drive_links.not_found"]() };
  let file: { mimeType?: string; trashed?: boolean };
  try {
    file = (await getDriveClient().getFile(newId, "id, mimeType, trashed")) as { mimeType?: string; trashed?: boolean };
  } catch (err) {
    if (err instanceof DriveApiError && err.status === 404) return { ok: false, error: x.noSuchFile };
    console.error(`repointDeadLink: ${err instanceof Error ? err.message : String(err)}`);
    return { ok: false, error: x.driveUnavailable };
  }
  const problem = repointProblem(dead.column_name as string, file);
  if (problem) return { ok: false, error: x[problem] };
  const { error } = await supabase.rpc("repoint_dead_drive_link", { p_dead_id: deadId, p_new_id: newId });
  if (error) return dbRefusal("repointDeadLink", error, t);
  revalidatePath("/management/drive-links");
  return { ok: true };
}

/** Take a dead link off its record. The record as it was is kept in drive_removed_links (0562). */
export async function removeDeadLink(deadId: string): Promise<ActionResult> {
  const { t } = await getT();
  if (!(await allowed())) return { ok: false, error: t.refusals["drive_links.not_allowed"]() };
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_dead_drive_link", { p_dead_id: deadId });
  if (error) return dbRefusal("removeDeadLink", error, t);
  revalidatePath("/management/drive-links");
  return { ok: true };
}
