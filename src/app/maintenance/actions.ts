"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { runWriteAction, type ActionResult, type WriteMessages } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import { getDriveClient } from "@/lib/google/drive";
import { getT } from "@/lib/i18n/get-t";
import { writeRequestIdFrom } from "@/lib/write-requests";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { syncJobFolderAfterChange } from "@/lib/maintenance/drive-sync";
import { isMaintenanceStatus, type MaintenanceStatus } from "@/lib/maintenance/status";
import { dbErrorText, dbErrorTextOrNull } from "@/lib/db-error-text";

// PI FAILOVER (D), 2026-11-01: every write here goes through runWriteAction() (docs/decisions/2026-11-01-write-paths-tail-a.md).
// A write added to this file goes through it too, or the page addresses it sits on can never be listed.
/** The words runWriteAction() needs; the same three for every write here. */
const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

type JobSaved = { jobId: string; driveWarning: string | null };

const refuse = (error: string) => ({ ok: false as const, error });

function str(formData: FormData, key: string): string | null {
  const value = formData.get(key);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** A non-negative amount of baht, or null when blank; NaN when unparseable. */
function money(formData: FormData, key: string): number | null {
  const raw = str(formData, key);
  if (raw === null) return null;
  const n = Number(raw.replace(/[,\s]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : Number.NaN;
}

/**
 * The paths that show a job: the board, the job itself, and the enclosure
 * hub it belongs to (whose Maintenance card counts open jobs).
 */
function revalidateJob(jobId: string, enclosureId: string | null) {
  revalidatePath("/maintenance");
  revalidatePath(`/maintenance/${jobId}`);
  if (enclosureId) revalidatePath(`/enclosures/${enclosureId}`);
}

/**
 * Makes the job's team exactly `userIds` (0063): the rows that aren't in
 * the list go, the ones missing are added. Two statements rather than a
 * wipe-and-rewrite so an unchanged member keeps their created_at.
 */
async function setAssignees(
  supabase: Awaited<ReturnType<typeof createClient>>,
  jobId: string,
  userIds: string[],
): Promise<string | null> {
  const { data: current, error: readError } = await supabase
    .from("maintenance_assignees")
    .select("user_id")
    .eq("maintenance_id", jobId)
    .returns<{ user_id: string }[]>();
  if (readError) return await dbErrorText("maintenance", readError);

  const have = new Set((current ?? []).map((r) => r.user_id));
  const want = new Set(userIds);
  const remove = [...have].filter((id) => !want.has(id));
  const add = [...want].filter((id) => !have.has(id));

  if (remove.length > 0) {
    const { error } = await supabase
      .from("maintenance_assignees")
      .delete()
      .eq("maintenance_id", jobId)
      .in("user_id", remove);
    if (error) return await dbErrorText("maintenance", error);
  }
  if (add.length > 0) {
    const { error } = await supabase
      .from("maintenance_assignees")
      .insert(add.map((user_id) => ({ maintenance_id: jobId, user_id })));
    if (error) return await dbErrorText("maintenance", error);
  }
  return null;
}

type ParsedFields = {
  title: string;
  description: string | null;
  status: MaintenanceStatus;
  enclosure_id: string | null;
  zone_id: string | null;
  place_text: string | null;
  due_date: string | null;
  estimated_cost: number | null;
  actual_cost: number | null;
  /** The team (0063): distinct login ids, possibly none. */
  assignee_ids: string[];
};

async function parseFields(
  formData: FormData,
): Promise<{ fields: ParsedFields } | { error: string }> {
  const { t } = await getT();
  const m = t.maintenance.errors;

  const title = str(formData, "title");
  if (!title) return { error: m.enterTitle };

  const status = str(formData, "status") ?? "Not Started";
  if (!isMaintenanceStatus(status)) return { error: m.invalidStatus };

  // An enclosure implies its zone (the database derives zone_id from it);
  // a zone alone means a zone-wide job.
  const enclosure_id = str(formData, "enclosureId");
  const zone_id = str(formData, "zoneId");
  const place_text = enclosure_id || zone_id ? null : str(formData, "placeText");
  if (!enclosure_id && !zone_id && !place_text) return { error: m.selectLocation };
  if (place_text && place_text.length > 120) return { error: m.placeTooLong };

  const due_date = str(formData, "dueDate");
  if (due_date && Number.isNaN(new Date(due_date).getTime())) {
    return { error: m.invalidDate };
  }

  const estimated_cost = money(formData, "estimatedCost");
  const actual_cost = money(formData, "actualCost");
  if (Number.isNaN(estimated_cost) || Number.isNaN(actual_cost)) {
    return { error: m.invalidCost };
  }

  return {
    fields: {
      title,
      description: str(formData, "description"),
      status,
      enclosure_id,
      zone_id: enclosure_id ? null : zone_id,
      place_text,
      due_date,
      estimated_cost,
      actual_cost,
      // Logins (0063); the FK to auth.users is the only check needed.
      assignee_ids: [
        ...new Set(
          formData
            .getAll("assigneeIds")
            .filter((v): v is string => typeof v === "string" && v.trim().length > 0),
        ),
      ],
    },
  };
}

/**
 * Logs a job. Returns the new id rather than redirecting: the form then
 * uploads whatever photos were picked while filling it in (one form, one
 * Save — the two-step "save, then upload" of the medical forms was the
 * thing the user didn't want here) and navigates itself when they're up.
 * RLS (0001) is what stops a volunteer: their insert returns no row.
 */
export async function createMaintenanceJob(formData: FormData): Promise<ActionResult<JobSaved>> {
  const { t } = await getT();
  return runWriteAction(
    "maintenance.createMaintenanceJob",
    write(t),
    { id: writeRequestIdFrom(formData), action: "maintenance.createMaintenanceJob", db: await createClient() },
    async () => {
    const parsed = await parseFields(formData);
    if ("error" in parsed) return refuse(parsed.error);
    const { fields } = parsed;

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("maintenance")
      .insert({
        title: fields.title,
        description: fields.description,
        status: fields.status,
        enclosure_id: fields.enclosure_id,
        zone_id: fields.zone_id,
        place_text: fields.place_text,
        due_date: fields.due_date,
        estimated_cost: fields.estimated_cost,
        actual_cost: fields.actual_cost,
      })
      .select("id")
      .limit(1)
      .returns<{ id: string }[]>();

    if (error) return refuse(error.code === "42501" ? t.common.notAllowed : await dbErrorText("maintenance", error));
    const row = data?.[0];
    if (!row) return refuse(t.maintenance.errors.saveFailed);

    const teamError = await setAssignees(supabase, row.id, fields.assignee_ids);
    if (teamError) return refuse(teamError);

    revalidateJob(row.id, fields.enclosure_id);
    return { ok: true, jobId: row.id, driveWarning: null };
  });
}

/**
 * Edits a job's details. The title and location are part of the Drive
 * path, so the folder (if the job has one) is moved/renamed afterwards.
 */
export async function updateMaintenanceJob(formData: FormData): Promise<ActionResult<JobSaved>> {
  const { t } = await getT();
  return runWriteAction(
    "maintenance.updateMaintenanceJob",
    write(t),
    { id: writeRequestIdFrom(formData), action: "maintenance.updateMaintenanceJob", db: await createClient() },
    async () => {
    const jobId = str(formData, "jobId");
    if (!jobId) return refuse(t.maintenance.errors.notFound);

    const parsed = await parseFields(formData);
    if ("error" in parsed) return refuse(parsed.error);
    const { fields } = parsed;

    const supabase = await createClient();
    const { data: before } = await supabase
      .from("maintenance")
      .select("enclosure_id")
      .eq("id", jobId)
      .limit(1)
      .returns<{ enclosure_id: string | null }[]>();

    const { data, error } = await supabase
      .from("maintenance")
      .update({
        title: fields.title,
        description: fields.description,
        status: fields.status,
        enclosure_id: fields.enclosure_id,
        zone_id: fields.zone_id,
        place_text: fields.place_text,
        due_date: fields.due_date,
        estimated_cost: fields.estimated_cost,
        actual_cost: fields.actual_cost,
      })
      .eq("id", jobId)
      .select("id")
      .returns<{ id: string }[]>();

    if (error) return refuse(error.code === "42501" ? t.common.notAllowed : await dbErrorText("maintenance", error));
    // RLS filters rather than rejects, so a volunteer (or a stale id) shows
    // up as "nothing updated".
    if (!data || data.length === 0) return refuse(t.maintenance.errors.notAuthorized);

    const teamError = await setAssignees(supabase, jobId, fields.assignee_ids);
    if (teamError) return refuse(teamError);

    const driveWarning = await syncJobFolderAfterChange(supabase, t, jobId);

    revalidateJob(jobId, fields.enclosure_id);
    const previousEnclosure = before?.[0]?.enclosure_id ?? null;
    if (previousEnclosure && previousEnclosure !== fields.enclosure_id) {
      revalidatePath(`/enclosures/${previousEnclosure}`);
    }
    return { ok: true, jobId, driveWarning };
  });
}

/**
 * The board's drag-and-drop and the job page's status buttons. The row is
 * updated first (the trigger stamps or clears date_completed), then the
 * Drive folder follows it into the new status folder.
 */
export async function setMaintenanceStatus(
  jobId: string,
  status: string,
  requestId: string | null,
): Promise<ActionResult<{ driveWarning: string | null }>> {
  const { t } = await getT();
  return runWriteAction(
    "maintenance.setMaintenanceStatus",
    write(t),
    { id: requestId, action: "maintenance.setMaintenanceStatus", db: await createClient() },
    async () => {
    if (!isMaintenanceStatus(status)) return refuse(t.maintenance.errors.invalidStatus);

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("maintenance")
      .update({ status })
      .eq("id", jobId)
      .select("id, enclosure_id")
      .returns<{ id: string; enclosure_id: string | null }[]>();

    if (error) return refuse(error.code === "42501" ? t.common.notAllowed : await dbErrorText("maintenance", error));
    const row = data?.[0];
    if (!row) return refuse(t.maintenance.errors.notAuthorized);

    const driveWarning = await syncJobFolderAfterChange(supabase, t, jobId);
    revalidateJob(jobId, row.enclosure_id);
    return { ok: true, driveWarning };
  });
}

/**
 * Removes a job for good: its file rows, the row itself, and then its
 * Drive folder (which takes the files with it) or, for a job that never
 * got a folder, nothing in Drive at all. The database goes first and is
 * the source of truth; a Drive failure after that leaves an orphaned
 * folder, which is a cleanup nuisance rather than a wrong record, so it
 * isn't allowed to fail the action. Redirects to the board on success, so
 * only a refusal ever comes back.
 * RLS (maintenance.delete, 0179) is what stops a role without it: their delete matches no row.
 */
export async function deleteMaintenanceJob(jobId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  // The redirect is taken AFTER the wrapper returns: runWriteAction() rethrows a redirect and would leave the claim
  // open, so a replay of a delete that did happen would answer "cannot tell" instead of finishing the same way.
  const result = await runWriteAction<object>(
    "maintenance.deleteMaintenanceJob",
    write(t),
    { id: requestId, action: "maintenance.deleteMaintenanceJob", db: await createClient() },
    async () => {
    const supabase = await createClient();

    const { data: rows } = await supabase
      .from("maintenance")
      .select("id, enclosure_id, drive_folder_id")
      .eq("id", jobId)
      .limit(1)
      .returns<{ id: string; enclosure_id: string | null; drive_folder_id: string | null }[]>();
    const job = rows?.[0];
    if (!job) return refuse(t.maintenance.errors.notFound);

    const { data: files } = await supabase
      .from("attachments")
      .select("drive_file_id")
      .eq("owner_type", "maintenance")
      .eq("owner_id", jobId)
      .returns<{ drive_file_id: string }[]>();

    // The job goes first: a caller RLS won't let delete it must not get to
    // strip its file rows (attachments are polymorphic, so no cascade does
    // this for us).
    const { data: deleted, error } = await supabase
      .from("maintenance")
      .delete()
      .eq("id", jobId)
      .select("id")
      .returns<{ id: string }[]>();
    if (error) return refuse(error.code === "42501" ? t.common.notAllowed : await dbErrorText("maintenance", error));
    if (!deleted || deleted.length === 0) return refuse(t.maintenance.errors.notAuthorized);

    const { error: filesError } = await supabase
      .from("attachments")
      .delete()
      .eq("owner_type", "maintenance")
      .eq("owner_id", jobId);
    if (filesError) return refuse(await dbErrorText("maintenance", filesError));

    try {
      const drive = getDriveClient();
      if (job.drive_folder_id) {
        // Trashing the folder takes everything under it in one call.
        await drive.trashFolder(job.drive_folder_id);
      } else {
        for (const file of files ?? []) await drive.trashFile(file.drive_file_id);
      }
    } catch {
      // See above: the record is gone; the folder can be tidied by hand.
    }

    revalidateJob(jobId, job.enclosure_id);
    return { ok: true };
  });
  if (result.ok) redirect("/maintenance");
  return result;
}

export async function deleteMaintenanceAttachment(
  jobId: string,
  attachmentId: string,
  requestId: string | null,
): Promise<ActionResult> {
  const { t } = await getT();
  return runWriteAction(
    "maintenance.deleteMaintenanceAttachment",
    write(t),
    { id: requestId, action: "maintenance.deleteMaintenanceAttachment", db: await createClient() },
    async () => {
      const supabase = await createClient();

      const { data: rows, error: selectError } = await supabase
        .from("attachments")
        .select("id, drive_file_id")
        .eq("id", attachmentId)
        .eq("owner_type", "maintenance")
        .eq("owner_id", jobId)
        .limit(1)
        .returns<{ id: string; drive_file_id: string }[]>();

      const attachment = rows?.[0];
      if (selectError || !attachment) {
        return refuse((await dbErrorTextOrNull("maintenance", selectError)) ?? t.maintenance.errors.fileNotFound);
      }

      // A refused delete under RLS matches no row without an error; only the
      // row count proves it went, so don't touch Drive without it.
      const { data: deletedRows, error: deleteError } = await supabase
        .from("attachments")
        .delete()
        .eq("id", attachmentId)
        .select("id");
      if (deleteError) return refuse(await dbErrorText("maintenance", deleteError));
      if (deletedRows?.length !== 1) return refuse(t.common.notAllowedToDeleteFile);

      try {
        await getDriveClient().trashFile(attachment.drive_file_id);
      } catch {
        // The DB record is already gone; an orphaned Drive file is a minor
        // cleanup issue, not worth failing the user-facing action over (same
        // tradeoff as deleteProcedureAttachment).
      }

      const { data: job } = await supabase
        .from("maintenance")
        .select("enclosure_id")
        .eq("id", jobId)
        .limit(1)
        .returns<{ enclosure_id: string | null }[]>();
      revalidateJob(jobId, job?.[0]?.enclosure_id ?? null);
      return { ok: true };
    },
  );
}
