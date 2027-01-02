"use server";

import { revalidatePath } from "next/cache";
import { runWriteAction, type ActionResult } from "@/lib/action-result";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { createClient } from "@/lib/supabase/server";
import { getDriveClient } from "@/lib/google/drive";
import { dbErrorText, dbErrorTextOrNull } from "@/lib/db-error-text";
import { heldPagesByBill } from "@/lib/bills/held-pages";
import { photoStorage } from "@/lib/google/photo-storage";
import type { BloodTestValueRow } from "@/components/BloodTestValues";
import { noteShownFiles } from "@/lib/photos/check-once";
import type { TrendValue } from "@/lib/medical/blood-trends";

export type BloodTestActionState = ActionResult;

export async function deleteBloodTestAttachment(
  residentId: string,
  attachmentId: string,
  requestId: string,
): Promise<BloodTestActionState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction(
    "residents.deleteBloodTestAttachment",
    { somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave },
    { id: requestId, action: "residents.deleteBloodTestAttachment", db: supabase },
    async () => {
    if (!can(await loadPermissions(), "medical.blood_tests")) return { ok: false, error: t.common.notAllowed };
    const { data: attachment, error: selectError } = await supabase
      .from("attachments")
      .select("id, drive_file_id")
      .eq("id", attachmentId)
      .eq("owner_type", "blood_test")
      .limit(1)
      .returns<{ id: string; drive_file_id: string }[]>();

    const attachmentRow = attachment?.[0];
    if (selectError || !attachmentRow) {
      return { ok: false, error: (await dbErrorTextOrNull("residents.id.blood-tests", selectError)) ?? (await getT()).t.uploads.errors.attachmentNotFound };
    }

    // Under RLS a refused delete matches no row and raises no error, so the
    // row count is the only proof it went; without it the Drive file below
    // would be trashed while the record survives.
    const { data: deletedRows, error: deleteError } = await supabase
      .from("attachments")
      .delete()
      .eq("id", attachmentId)
      .select("id");

    if (deleteError) {
      return { ok: false, error: await dbErrorText("residents.id.blood-tests", deleteError) };
    }
    if (deletedRows?.length !== 1) {
      return { ok: false, error: t.common.notAllowedToDeleteFile };
    }

    try {
      await getDriveClient().trashFile(attachmentRow.drive_file_id);
    } catch {
      // The DB record is already gone; an orphaned Drive file is a minor
      // cleanup issue, not worth failing the user-facing action over (same
      // tradeoff as deletePhoto in residents/[id]/photos/actions.ts).
    }

    revalidatePath(`/residents/${residentId}`);
    revalidatePath(`/residents/${residentId}/blood-tests`);
    return { ok: true };
    },
  );
}

const VALUE_COLUMNS = "blood_test_id, analyte, printed_name, value, qualifier, value_text, unit, range_low, range_high, range_text";

/** One test's values and files, read when the test is opened and not before (#pgfx2 t16). A read only; RLS asks the same card. */
export async function loadBloodTestDetail(testId: string): Promise<
  | { ok: true; values: (BloodTestValueRow & { blood_test_id: string })[]; attachments: { id: string; drive_file_id: string; file_name: string | null }[]; filesWaiting: number }
  | { ok: false; error: string }
> {
  const { t } = await getT();
  if (!can(await loadPermissions(), "medical.blood_tests", "read")) return { ok: false, error: t.common.notAllowed };
  const supabase = await createClient();
  const [values, files] = await Promise.all([
    supabase.from("blood_test_values").select(VALUE_COLUMNS).eq("blood_test_id", testId).order("created_at", { ascending: true }).returns<(BloodTestValueRow & { blood_test_id: string })[]>(),
    supabase.from("attachments").select("id, drive_file_id, file_name").eq("owner_type", "blood_test").eq("owner_id", testId).order("uploaded_at", { ascending: true }).returns<{ id: string; drive_file_id: string; file_name: string | null }[]>(),
  ]);
  const failed = values.error ?? files.error;
  if (failed) return { ok: false, error: await dbErrorText("residents.id.blood-tests", failed) };
  // Check once (#phstd t9): a blood-test page is never public, so noting it asks nothing.
  await noteShownFiles(supabase, (files.data ?? []).map((f) => f.drive_file_id), { neverPublic: true });
  // Files held while Drive is disconnected (#emhld) only exist while storage is not working.
  const { usable, unknown } = await photoStorage();
  const held = await heldPagesByBill([testId], usable && !unknown, async (rid) => (await supabase.rpc("record_files_waiting", { p_owner_type: "blood_test", p_owner_id: rid })).data as number | null);
  return { ok: true, values: values.data ?? [], attachments: files.data ?? [], filesWaiting: held.get(testId) ?? 0 };
}

/** Every saved value of one resident's tests, for Results over time: read only when it is opened. */
export async function loadBloodTrendValues(residentId: string): Promise<{ ok: true; values: TrendValue[] } | { ok: false; error: string }> {
  const { t } = await getT();
  if (!can(await loadPermissions(), "medical.blood_tests", "read")) return { ok: false, error: t.common.notAllowed };
  const supabase = await createClient();
  const { data: tests, error } = await supabase.from("blood_tests").select("id").eq("resident_id", residentId).returns<{ id: string }[]>();
  if (error) return { ok: false, error: await dbErrorText("residents.id.blood-tests", error) };
  const ids = (tests ?? []).map((r) => r.id);
  const values: TrendValue[] = [];
  // Read in pages: a long history passes the 1,000-row limit of one read.
  for (let from = 0; ids.length > 0; from += 1000) {
    const page = await supabase.from("blood_test_values").select(VALUE_COLUMNS).in("blood_test_id", ids).order("created_at", { ascending: true }).range(from, from + 999).returns<TrendValue[]>();
    if (page.error) return { ok: false, error: await dbErrorText("residents.id.blood-tests", page.error) };
    values.push(...(page.data ?? []));
    if ((page.data ?? []).length < 1000) break;
  }
  return { ok: true, values };
}
