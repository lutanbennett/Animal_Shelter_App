"use server";

import { revalidatePath } from "next/cache";
import { runWriteAction, type ActionResult, type WriteMessages } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import { getDriveClient } from "@/lib/google/drive";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import {
  deleteProjectDriveFolder,
  syncProjectFolderMove,
  syncProjectFolderRename,
} from "@/lib/projects/drive-sync";
import { labelValuesFromForm, withLabelValues, type Labels, readCurrentLabels } from "@/lib/i18n/labels";
import { dbErrorText, dbErrorTextOrNull } from "@/lib/db-error-text";

type ProjectOutcome = {
  driveWarning?: string | null;
  /** The folder the caller should now be looking at (a new folder's id). */
  folderId?: string;
};

const refuse = (error: string) => ({ ok: false as const, error });

// PI FAILOVER (D), 2026-11-01: every write here goes through runWriteAction()
// (docs/decisions/2026-11-01-write-paths-tail-b.md). Each action takes the request id as its LAST argument.
const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

function str(formData: FormData, key: string): string | null {
  const value = formData.get(key);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Postgres raises the trigger messages from 0034 ("Categories cannot be
 * renamed or moved.", …) and unique_violation for a duplicate sibling.
 * Translate the ones a user can hit; pass anything else through.
 */
async function friendlyDbError(error: { code?: string; message?: string } | string): Promise<string> {
  // A string is already words for a person (setAssignees hands one back).
  if (typeof error === "string") return error;
  const message = error.message ?? "";
  const { t } = await getT();
  const e = t.projects.errors;
  if (/project_folders_sibling_name_key|project_folders_root_name_key/.test(message)) {
    return e.duplicateName;
  }
  if (/own subfolder/.test(message)) return e.moveIntoSelf;
  if (/Categories cannot/.test(message)) return e.categoryLocked;
  if (/cannot contain/.test(message)) return e.slashInName;
  if (/project_origin_other_shelter/.test(message)) return e.originOtherShelter;
  if (/project_origin_other_shelter/.test(message)) return e.originOtherShelter;
  return dbErrorText("projects", error);
}

/** The pages that show a folder: itself, its parent (counts) and the root. */
function revalidateFolder(folderId: string | null, parentId: string | null) {
  revalidatePath("/projects");
  if (folderId) revalidatePath(`/projects/${folderId}`);
  if (parentId) revalidatePath(`/projects/${parentId}`);
}

/** The submitted date: a full day, or a month and year (stored as the 1st, 0663). Null when missing or not real. */
function readProjectDate(formData: FormData): { date: string; precision: "day" | "month" } | null {
  if (str(formData, "projectDatePrecision") === "month") {
    const month = Number(str(formData, "projectMonth"));
    const year = Number(str(formData, "projectYear"));
    if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 1900 || year > 2100) return null;
    return { date: `${year}-${String(month).padStart(2, "0")}-01`, precision: "month" };
  }
  const value = str(formData, "projectDate");
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const day = new Date(value);
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(value) ? { date: value, precision: "day" } : null;
}

/** The folder's stored labels, read first so saving the Thai name keeps every other language. */
async function currentFolderLabels(supabase: Awaited<ReturnType<typeof createClient>>, folderId: string): Promise<Labels> {
  const read = await readCurrentLabels(supabase.from("project_folders").select("labels").eq("id", folderId).maybeSingle<{ labels: Labels }>());
  // A failed read must stop the save (CR-46): the write would otherwise replace every language with one.
  if (read.error) throw new Error(await dbErrorText("projects", read.error));
  return read.labels;
}

export async function createProjectFolder(
  parentId: string,
  formData: FormData,
  requestId: string,
): Promise<ActionResult<ProjectOutcome>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<ProjectOutcome>("projects.createProjectFolder", write(t), { id: requestId, action: "projects.createProjectFolder", db: supabase }, async () => {
    const name = str(formData, "name");
    if (!name) return refuse(t.projects.errors.nameRequired);
    const projectDate = readProjectDate(formData);
    if (!projectDate) return refuse(t.projects.errors.invalidDate);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from("project_folders")
      .insert({
        // Overwritten by the trigger from the parent; a value is needed to
        // satisfy NOT NULL before the trigger runs.
        top_level_category: "Miscellaneous",
        parent_folder_id: parentId,
        name,
        project_date: projectDate.date,
        project_date_precision: projectDate.precision,
        labels: withLabelValues(null, "name", labelValuesFromForm(formData, "name")),
        created_by: user?.id ?? null,
      })
      .select("id")
      .limit(1)
      .returns<{ id: string }[]>();

    if (error) return refuse(error.code === "42501" ? t.common.notAllowed : await friendlyDbError(error));
    const row = data?.[0];
    // RLS filters rather than rejects: a volunteer's insert returns no row.
    if (!row) return refuse(t.projects.errors.notAuthorized);

    revalidateFolder(row.id, parentId);
    return { ok: true, folderId: row.id };
  });
}

export async function renameProjectFolder(
  folderId: string,
  formData: FormData,
  requestId: string,
): Promise<ActionResult<ProjectOutcome>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<ProjectOutcome>("projects.renameProjectFolder", write(t), { id: requestId, action: "projects.renameProjectFolder", db: supabase }, async () => {
    const name = str(formData, "name");
    if (!name) return refuse(t.projects.errors.nameRequired);

    const current = await currentFolderLabels(supabase, folderId);
    const { data, error } = await supabase
      .from("project_folders")
      .update({ name, labels: withLabelValues(current, "name", labelValuesFromForm(formData, "name")) })
      .eq("id", folderId)
      .select("id, parent_folder_id")
      .returns<{ id: string; parent_folder_id: string | null }[]>();

    if (error) return refuse(error.code === "42501" ? t.common.notAllowed : await friendlyDbError(error));
    const row = data?.[0];
    if (!row) return refuse(t.projects.errors.notAuthorized);

    const driveWarning = await syncProjectFolderRename(supabase, t, folderId);
    revalidateFolder(folderId, row.parent_folder_id);
    return { ok: true, driveWarning };
  });
}

/** The info card: story, date, location, public flag. */
export async function updateProjectFolderInfo(
  folderId: string,
  formData: FormData,
  requestId: string,
): Promise<ActionResult<ProjectOutcome>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<ProjectOutcome>("projects.updateProjectFolderInfo", write(t), { id: requestId, action: "projects.updateProjectFolderInfo", db: supabase }, async () => {
    const projectDate = readProjectDate(formData);
    if (!projectDate) return refuse(t.projects.errors.invalidDate);

    // projects.publish owns the website switch (0182): without it the form leaves is_public as it is.
    const canPublish = can(await loadPermissions(), "projects.publish");
    const { data: before, error: readError } = await supabase
      .from("project_folders")
      .select("labels, project_date")
      .eq("id", folderId)
      .maybeSingle<{ labels: Labels; project_date: string | null }>();
    if (readError) throw new Error(readError.message);
    const current = before?.labels ?? null;
    const { data, error } = await supabase
      .from("project_folders")
      .update({
        labels: withLabelValues(current, "name", labelValuesFromForm(formData, "name")),
        summary: str(formData, "summary"),
        project_date: projectDate.date,
        project_date_precision: projectDate.precision,
        location: str(formData, "location"),
        // The origin picker is drawn only when the login can read the current origin (or there is none), and says so with
        // originField; without it the save leaves origin_id as it is (#prlnk, 0691). The trigger refuses another shelter's.
        ...(formData.get("originField") === "1" ? { origin_id: str(formData, "originId") } : {}),
        ...(canPublish ? { is_public: formData.get("isPublic") === "on" } : {}),
      })
      .eq("id", folderId)
      .select("id, parent_folder_id")
      .returns<{ id: string; parent_folder_id: string | null }[]>();

    if (error) return refuse(error.code === "42501" ? t.common.notAllowed : await friendlyDbError(error));
    const row = data?.[0];
    if (!row) return refuse(t.projects.errors.notAuthorized);

    // The Drive folder is named from the date, so a changed date renames it.
    const driveWarning =
      before?.project_date === projectDate.date ? null : await syncProjectFolderRename(supabase, t, folderId);
    revalidateFolder(folderId, row.parent_folder_id);
    return { ok: true, driveWarning };
  });
}

export async function setProjectFolderPublic(
  folderId: string,
  isPublic: boolean,
  requestId: string,
): Promise<ActionResult<ProjectOutcome>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<ProjectOutcome>("projects.setProjectFolderPublic", write(t), { id: requestId, action: "projects.setProjectFolderPublic", db: supabase }, async () => {
    // The same activity the database's own rule asks (0182); the check here lets the page's control and the action agree.
    if (!can(await loadPermissions(), "projects.publish")) return refuse(t.common.notAllowed);
    const { data, error } = await supabase
      .from("project_folders")
      .update({ is_public: isPublic })
      .eq("id", folderId)
      .select("id, parent_folder_id")
      .returns<{ id: string; parent_folder_id: string | null }[]>();

    if (error) return refuse(error.code === "42501" ? t.common.notAllowed : await friendlyDbError(error));
    const row = data?.[0];
    if (!row) return refuse(t.projects.errors.notAuthorized);

    revalidateFolder(folderId, row.parent_folder_id);
    return { ok: true };
  });
}

export async function moveProjectFolder(
  folderId: string,
  newParentId: string,
  requestId: string,
): Promise<ActionResult<ProjectOutcome>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<ProjectOutcome>("projects.moveProjectFolder", write(t), { id: requestId, action: "projects.moveProjectFolder", db: supabase }, async () => {
    const { data: before } = await supabase
      .from("project_folders")
      .select("parent_folder_id")
      .eq("id", folderId)
      .limit(1)
      .returns<{ parent_folder_id: string | null }[]>();
    const previousParent = before?.[0]?.parent_folder_id ?? null;
    if (previousParent === newParentId) return { ok: true };

    const { data, error } = await supabase
      .from("project_folders")
      .update({ parent_folder_id: newParentId })
      .eq("id", folderId)
      .select("id")
      .returns<{ id: string }[]>();

    if (error) return refuse(error.code === "42501" ? t.common.notAllowed : await friendlyDbError(error));
    if (!data || data.length === 0) return refuse(t.projects.errors.notAuthorized);

    const driveWarning = await syncProjectFolderMove(supabase, t, folderId);
    revalidateFolder(folderId, newParentId);
    if (previousParent) revalidatePath(`/projects/${previousParent}`);
    return { ok: true, driveWarning };
  });
}

/**
 * Only an empty folder can be deleted — no subfolders, no photos — so
 * nothing in Drive is ever removed except the (empty) folder itself.
 */
export async function deleteProjectFolder(folderId: string, requestId: string): Promise<ActionResult<ProjectOutcome>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<ProjectOutcome>("projects.deleteProjectFolder", write(t), { id: requestId, action: "projects.deleteProjectFolder", db: supabase }, async () => {
    const { data: rows } = await supabase
      .from("project_folder_summary")
      .select("id, parent_folder_id, drive_folder_id, child_count, photo_count")
      .eq("id", folderId)
      .limit(1)
      .returns<
        {
          id: string;
          parent_folder_id: string | null;
          drive_folder_id: string | null;
          child_count: number;
          photo_count: number;
        }[]
      >();
    const folder = rows?.[0];
    if (!folder) return refuse(t.projects.errors.notFound);
    if (folder.child_count > 0 || folder.photo_count > 0) {
      return refuse(t.projects.errors.notEmpty);
    }

    const { data, error } = await supabase
      .from("project_folders")
      .delete()
      .eq("id", folderId)
      .select("id")
      .returns<{ id: string }[]>();

    if (error) return refuse(error.code === "42501" ? t.common.notAllowed : await friendlyDbError(error));
    if (!data || data.length === 0) return refuse(t.projects.errors.notAuthorized);

    const driveWarning = await deleteProjectDriveFolder(t, folder.drive_folder_id);
    revalidateFolder(null, folder.parent_folder_id);
    return { ok: true, driveWarning, folderId: folder.parent_folder_id ?? undefined };
  });
}

export async function setProjectCoverPhoto(
  folderId: string,
  attachmentId: string | null,
  requestId: string,
): Promise<ActionResult<ProjectOutcome>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<ProjectOutcome>("projects.setProjectCoverPhoto", write(t), { id: requestId, action: "projects.setProjectCoverPhoto", db: supabase }, async () => {
    if (attachmentId) {
      const { data: photo } = await supabase
        .from("attachments")
        .select("id")
        .eq("id", attachmentId)
        .eq("owner_type", "project")
        .eq("owner_id", folderId)
        .neq("media_kind", "video")
        .limit(1)
        .returns<{ id: string }[]>();
      if (!photo?.[0]) return refuse(t.projects.errors.photoNotFound);
    }

    const { data, error } = await supabase
      .from("project_folders")
      .update({ cover_attachment_id: attachmentId })
      .eq("id", folderId)
      .select("id, parent_folder_id")
      .returns<{ id: string; parent_folder_id: string | null }[]>();

    if (error) return refuse(error.code === "42501" ? t.common.notAllowed : await friendlyDbError(error));
    const row = data?.[0];
    if (!row) return refuse(t.projects.errors.notAuthorized);

    revalidateFolder(folderId, row.parent_folder_id);
    return { ok: true };
  });
}

export async function updateProjectPhotoCaption(
  folderId: string,
  attachmentId: string,
  formData: FormData,
  requestId: string,
): Promise<ActionResult<ProjectOutcome>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<ProjectOutcome>("projects.updateProjectPhotoCaption", write(t), { id: requestId, action: "projects.updateProjectPhotoCaption", db: supabase }, async () => {
    const { data, error } = await supabase
      .from("attachments")
      .update({ caption: str(formData, "caption") })
      .eq("id", attachmentId)
      .eq("owner_type", "project")
      .eq("owner_id", folderId)
      .select("id")
      .returns<{ id: string }[]>();

    if (error) return refuse(error.code === "42501" ? t.common.notAllowed : await dbErrorText("projects", error));
    if (!data || data.length === 0) return refuse(t.projects.errors.notAuthorized);

    revalidatePath(`/projects/${folderId}`);
    return { ok: true };
  });
}

export async function deleteProjectPhoto(
  folderId: string,
  attachmentId: string,
  requestId: string,
): Promise<ActionResult<ProjectOutcome>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction<ProjectOutcome>("projects.deleteProjectPhoto", write(t), { id: requestId, action: "projects.deleteProjectPhoto", db: supabase }, async () => {
    const { data: rows, error: selectError } = await supabase
      .from("attachments")
      .select("id, drive_file_id")
      .eq("id", attachmentId)
      .eq("owner_type", "project")
      .eq("owner_id", folderId)
      .limit(1)
      .returns<{ id: string; drive_file_id: string }[]>();

    const photo = rows?.[0];
    if (selectError || !photo) {
      return refuse((await dbErrorTextOrNull("projects", selectError)) ?? t.projects.errors.photoNotFound);
    }

    // cover_attachment_id is `on delete set null` (0034), so a deleted cover
    // simply falls back to the newest photo in the summary view.
    // A refused delete under RLS matches no row without an error; only the
    // row count proves it went, so don't touch Drive without it.
    const { data: deletedRows, error: deleteError } = await supabase
      .from("attachments")
      .delete()
      .eq("id", attachmentId)
      .select("id");
    if (deleteError) return refuse(await dbErrorText("projects", deleteError));
    if (deletedRows?.length !== 1) return refuse(t.common.notAllowedToDeleteFile);

    try {
      await getDriveClient().trashFile(photo.drive_file_id);
    } catch {
      // The row is gone; an orphaned Drive file is a minor cleanup, not a
      // failed action (same tradeoff as deleteMaintenanceAttachment).
    }

    const { data: folder } = await supabase
      .from("project_folders")
      .select("parent_folder_id")
      .eq("id", folderId)
      .limit(1)
      .returns<{ parent_folder_id: string | null }[]>();
    revalidateFolder(folderId, folder?.[0]?.parent_folder_id ?? null);
    return { ok: true };
  });
}
