"use server";

import { refresh, revalidatePath } from "next/cache";
import { runWriteAction, type ActionRefusal, type ActionResult, type WriteMessages } from "@/lib/action-result";
import { writeRequestIdFrom } from "@/lib/write-requests";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { getDriveClient } from "@/lib/google/drive";
import { dbErrorText } from "@/lib/db-error-text";

export type OriginFormState = ActionResult<{ success: string }> | undefined;

const refuse = (error: string): ActionRefusal => ({ ok: false, error });
const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Saves an origin's name, date and story. Asks reference.origins, the activity group_origins' write policy asks (0609). */
export async function saveOrigin(_state: OriginFormState, formData: FormData): Promise<OriginFormState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("origins.saveOrigin", write(t), { id: writeRequestIdFrom(formData), action: "origins.saveOrigin", db: supabase }, async () => {
    if (!can(await loadPermissions(), "reference.origins")) return refuse(t.admin.origins.errors.notAllowed);
    const id = String(formData.get("id") ?? "");
    if (!UUID.test(id)) return refuse(t.admin.origins.notFound);
    const name = String(formData.get("name") ?? "").trim();
    if (!name) return refuse(t.admin.origins.errors.nameRequired);
    const dateRaw = String(formData.get("date") ?? "").trim();
    if (dateRaw && !/^\d{4}-\d{2}-\d{2}$/.test(dateRaw)) return refuse(t.admin.origins.errors.dateInvalid);
    const notes = String(formData.get("notes") ?? "").trim() || null;

    const websiteStory = String(formData.get("websiteStory") ?? "");
    if (!["none", "same", "separate"].includes(websiteStory)) return refuse(t.common.somethingWentWrong("origins"));
    const websiteStoryText = String(formData.get("websiteStoryText") ?? "").trim() || null;

    const { error } = await supabase
      .from("group_origins")
      .update({ name, date: dateRaw || null, notes, website_story: websiteStory, website_story_text: websiteStoryText })
      .eq("id", id);
    if (error) return refuse(await dbErrorText("admin.origins", error));
    revalidatePath("/admin/origins");
    revalidatePath(`/admin/origins/${id}`);
    revalidatePath("/adopt", "layout");
    refresh();
    return { ok: true, success: t.admin.origins.saved };
  });
}

/** Removes one photo or video from an origin: the row (attachments' own policy asks reference.origins) and then the Drive file, best effort. */
export async function removeOriginMedia(originId: string, attachmentId: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("origins.removeOriginMedia", write(t), { id: requestId, action: "origins.removeOriginMedia", db: supabase }, async () => {
    if (!can(await loadPermissions(), "reference.origins")) return refuse(t.admin.origins.errors.notAllowed);
    if (!UUID.test(originId) || !UUID.test(attachmentId)) return refuse(t.admin.origins.notFound);
    const { data: row } = await supabase
      .from("attachments")
      .select("id, drive_file_id")
      .eq("id", attachmentId)
      .eq("owner_type", "group_origin")
      .eq("owner_id", originId)
      .maybeSingle<{ id: string; drive_file_id: string }>();
    if (!row) return refuse(t.admin.origins.notFound);
    const { error } = await supabase.from("attachments").delete().eq("id", attachmentId);
    if (error) return refuse(await dbErrorText("admin.origins", error));
    try {
      await getDriveClient().trashFile(row.drive_file_id);
    } catch {
      // The row is what makes the file reachable; a file left in Drive is harmless.
    }
    revalidatePath(`/admin/origins/${originId}`);
    refresh();
    return { ok: true };
  });
}

/** Archives or restores an origin (0611). Asks reference.origins, the activity group_origins' update policy asks. Residents stay linked. */
export async function setOriginArchived(id: string, archive: boolean, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("origins.setOriginArchived", write(t), { id: requestId, action: "origins.setOriginArchived", db: supabase }, async () => {
    if (!can(await loadPermissions(), "reference.origins")) return refuse(t.admin.origins.errors.notAllowed);
    if (!UUID.test(id)) return refuse(t.admin.origins.notFound);
    const { data: user } = await supabase.auth.getUser();
    const patch = archive ? { archived_at: new Date().toISOString(), archived_by: user.user?.id ?? null } : { archived_at: null, archived_by: null };
    const { error } = await supabase.from("group_origins").update(patch).eq("id", id);
    if (error) return refuse(await dbErrorText("admin.origins", error));
    revalidatePath("/admin/origins");
    revalidatePath(`/admin/origins/${id}`);
    revalidatePath("/residents/new");
    refresh();
    return { ok: true };
  });
}
