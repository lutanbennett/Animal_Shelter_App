"use server";

import { refresh, revalidatePath } from "next/cache";
import { labelValuesFromForm, readCurrentLabels, withLabelValues, type Labels, type LabelValues } from "@/lib/i18n/labels";
import {
  runWriteAction,
  type ActionRefusal,
  type ActionResult,
  type WriteMessages,
} from "@/lib/action-result";
import { writeRequestIdFrom } from "@/lib/write-requests";
import { dbRefusal } from "@/lib/db-refusal";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { dbErrorText } from "@/lib/db-error-text";

export type BloodTestTypeFormState = ActionResult<{ success: string }> | undefined;

const refuse = (error: string): ActionRefusal => ({ ok: false, error });

/** The words runWriteAction() needs; the same three for every write here. */
const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

function revalidateBloodTestTypePages() {
  revalidatePath("/admin/blood-test-types");
  revalidatePath("/admin/medical-settings");
  // The blood test form's picker and the tab's blood_test_types(name) embeds
  // read this table too.
  revalidatePath("/blood-tests/new");
  revalidatePath("/residents", "layout");
  // revalidatePath alone leaves the client router showing the row it had
  // when the action was called from a button (a <form action> refreshes
  // on its own); refresh() re-renders the page the caller is on.
  refresh();
}

async function countBloodTests(id: string) {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("blood_tests")
    .select("id", { count: "exact", head: true })
    .eq("blood_test_type_id", id);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function createBloodTestType(
  _state: BloodTestTypeFormState,
  formData: FormData,
): Promise<BloodTestTypeFormState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("bloodTestTypes.createBloodTestType", write(t), { id: writeRequestIdFrom(formData), action: "bloodTestTypes.createBloodTestType", db: supabase }, async () => {
    if (!can(await loadPermissions(), "reference.types")) return refuse(t.admin.security.errors.adminAccessRequired);

    const name = (formData.get("name") as string | null)?.trim();
    if (!name) return refuse(t.admin.bloodTestTypes.errors.nameRequired);
    // Optional: an empty Thai name means Thai readers see the English (0166).
    const nameLabels = labelValuesFromForm(formData, "name");
    const { error } = await supabase.from("blood_test_types").insert({ name, labels: withLabelValues({}, "name", nameLabels) });

    if (error) return refuse(await dbErrorText("admin.blood-test-types", error));

    revalidateBloodTestTypePages();
    return { ok: true, success: t.admin.bloodTestTypes.createdType(name) };
  });
}

export async function updateBloodTestType(
  id: string,
  requestId: string,
  fields: { name: string; nameLabels: LabelValues },
): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("bloodTestTypes.updateBloodTestType", write(t), { id: requestId, action: "bloodTestTypes.updateBloodTestType", db: supabase }, async () => {
    if (!can(await loadPermissions(), "reference.types")) return refuse(t.admin.security.errors.adminAccessRequired);

    const name = fields.name.trim();
    if (!name) return refuse(t.admin.bloodTestTypes.errors.nameRequired);
    // Merge the Thai key into labels so other languages' keys survive (0506's trigger copies it to _th).
    const cur = await readCurrentLabels(supabase.from("blood_test_types").select("labels").eq("id", id).maybeSingle<{ labels: Labels }>());

    if (cur.error) return refuse(await dbErrorText("admin.blood-test-types", cur.error));
    const { error } = await supabase
      .from("blood_test_types")
      .update({ name, labels: withLabelValues(cur?.labels, "name", fields.nameLabels) })
      .eq("id", id);

    if (error) return refuse(await dbErrorText("admin.blood-test-types", error));
    revalidateBloodTestTypePages();
    return { ok: true };
  });
}

export async function deleteBloodTestType(id: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("bloodTestTypes.deleteBloodTestType", write(t), { id: requestId, action: "bloodTestTypes.deleteBloodTestType", db: supabase }, async () => {
    if (!can(await loadPermissions(), "reference.types")) return refuse(t.admin.security.errors.adminAccessRequired);

    // blood_tests.blood_test_type_id has no cascade: a type that has ever been
    // logged is part of a resident's medical record. Say so instead of
    // surfacing the foreign-key error.
    const count = await countBloodTests(id);
    if (count > 0) {
      return refuse(t.admin.bloodTestTypes.errors.hasBloodTests(count));
    }
    const { error } = await supabase
      .from("blood_test_types")
      .delete()
      .eq("id", id);

    if (error) return refuse(await dbErrorText("admin.blood-test-types", error));
    revalidateBloodTestTypePages();
    return { ok: true };
  });
}

/**
 * Moves every blood test from `fromId` onto `intoId` and deletes `fromId`,
 * in one transaction (0050). Returns how many blood tests moved.
 */
export async function mergeBloodTestType(
  fromId: string,
  requestId: string,
  intoId: string,
): Promise<ActionResult<{ count: number }>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("bloodTestTypes.mergeBloodTestType", write(t), { id: requestId, action: "bloodTestTypes.mergeBloodTestType", db: supabase }, async () => {
    if (!can(await loadPermissions(), "reference.types")) return refuse(t.admin.security.errors.adminAccessRequired);
    if (fromId === intoId) {
      return refuse(t.admin.bloodTestTypes.errors.mergeSelf);
    }
    const { data, error } = await supabase.rpc("merge_blood_test_type", {
      p_from: fromId,
      p_into: intoId,
    });
    if (error) return dbRefusal("bloodTestTypes.mergeBloodTestType", error, t);

    revalidateBloodTestTypePages();
    return { ok: true, count: (data as number | null) ?? 0 };
  });
}
