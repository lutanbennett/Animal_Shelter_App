"use server";

import { revalidatePath } from "next/cache";
import { labelValuesFromForm, readCurrentLabels, withLabelValues, type Labels, type LabelValues } from "@/lib/i18n/labels";
import {
  runWriteAction,
  type ActionRefusal,
  type ActionResult,
  type WriteMessages,
} from "@/lib/action-result";
import { writeRequestIdFrom } from "@/lib/write-requests";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { parseBahtAmount } from "@/lib/format";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { dbErrorText } from "@/lib/db-error-text";

export type ImmunizationTypeFormState = ActionResult<{ success: string }> | undefined;

const refuse = (error: string): ActionRefusal => ({ ok: false, error });

/** The words runWriteAction() needs; the same three for every write here. */
const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

type IntervalResult = { ok: true; value: number | null } | { ok: false };

function parseIntervalMonths(raw: string | null): IntervalResult {
  if (!raw) return { ok: true, value: null };
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    return { ok: false };
  }
  return { ok: true, value };
}

export async function createImmunizationType(
  _state: ImmunizationTypeFormState,
  formData: FormData,
): Promise<ImmunizationTypeFormState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("immunizationTypes.createImmunizationType", write(t), { id: writeRequestIdFrom(formData), action: "immunizationTypes.createImmunizationType", db: supabase }, async () => {
    if (!can(await loadPermissions(), "reference.types")) return refuse(t.admin.security.errors.adminAccessRequired);

    const name = (formData.get("name") as string | null)?.trim();
    const isMandatory = formData.get("isMandatory") === "on";
    const intervalRaw = formData.get("intervalMonths") as string | null;

    if (!name) return refuse(t.admin.immunizationTypes.errors.nameRequired);

    const interval = parseIntervalMonths(intervalRaw);
    if (!interval.ok) return refuse(t.admin.immunizationTypes.errors.intervalPositive);

    // Optional: a vaccine can be listed before anyone knows what it costs.
    const cost = parseBahtAmount(formData.get("cost") as string | null);
    if (!cost.ok) return refuse(t.admin.immunizationTypes.errors.costInvalid);
    const { error } = await supabase.from("immunization_types").insert({
      name,
      // Optional: empty means Thai readers see the English (0166).
      labels: withLabelValues({}, "name", labelValuesFromForm(formData, "name")),
      is_mandatory: isMandatory,
      interval_months: interval.value,
      cost: cost.value,
    });

    if (error) return refuse(await dbErrorText("admin.immunization-types", error));

    revalidatePath("/admin/immunization-types");
    revalidatePath("/admin/medical-settings");
    return { ok: true, success: t.admin.immunizationTypes.createdType(name) };
  });
}

export async function updateImmunizationType(
  id: string,
  requestId: string,
  fields: {
    name: string;
    nameLabels: LabelValues;
    isMandatory: boolean;
    intervalMonths: number | null;
    /** Baht per dose, or null for "not priced yet" (0071). */
    cost: number | null;
    /**
     * Doses on the shelf. Undefined = leave the count alone (renaming a
     * vaccine must not restamp it, 0083); null = clear it back to "not counted".
     */
    stockOnHand?: number | null;
  },
): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("immunizationTypes.updateImmunizationType", write(t), { id: requestId, action: "immunizationTypes.updateImmunizationType", db: supabase }, async () => {
    if (!can(await loadPermissions(), "reference.types")) return refuse(t.admin.security.errors.adminAccessRequired);
    if (!fields.name.trim()) {
      return refuse(t.admin.immunizationTypes.errors.nameRequired);
    }
    if (fields.intervalMonths != null && fields.intervalMonths <= 0) {
      return refuse(t.admin.immunizationTypes.errors.intervalPositive);
    }
    // Re-checked here, not only in the table: null clears the price back to
    // "not priced yet", but a bad number must not become one.
    const cost = parseBahtAmount(fields.cost?.toString() ?? null);
    if (!cost.ok) return refuse(t.admin.immunizationTypes.errors.costInvalid);

    if (fields.stockOnHand != null && !(fields.stockOnHand >= 0)) {
      return refuse(t.admin.immunizationTypes.errors.stockInvalid);
    }
    // Merge the Thai key into labels so other languages' keys survive (0506's trigger copies it to _th).
    const cur = await readCurrentLabels(supabase.from("immunization_types").select("labels").eq("id", id).maybeSingle<{ labels: Labels }>());

    if (cur.error) return refuse(await dbErrorText("admin.immunization-types", cur.error));
    const { error } = await supabase
      .from("immunization_types")
      .update({
        // Only named when it changed: the trigger restamps the count whenever it is in the SET list.
        ...(fields.stockOnHand !== undefined ? { stock_on_hand: fields.stockOnHand } : {}),
        name: fields.name.trim(),
        labels: withLabelValues(cur?.labels, "name", fields.nameLabels),
        is_mandatory: fields.isMandatory,
        interval_months: fields.intervalMonths,
        cost: cost.value,
      })
      .eq("id", id);

    if (error) return refuse(await dbErrorText("admin.immunization-types", error));
    revalidatePath("/admin/immunization-types");
    revalidatePath("/admin/medical-settings");
    return { ok: true };
  });
}

export async function deleteImmunizationType(id: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("immunizationTypes.deleteImmunizationType", write(t), { id: requestId, action: "immunizationTypes.deleteImmunizationType", db: supabase }, async () => {
    if (!can(await loadPermissions(), "reference.types")) return refuse(t.admin.security.errors.adminAccessRequired);
    const { error } = await supabase
      .from("immunization_types")
      .delete()
      .eq("id", id);

    if (error) return refuse(await dbErrorText("admin.immunization-types", error));
    revalidatePath("/admin/immunization-types");
    revalidatePath("/admin/medical-settings");
    return { ok: true };
  });
}
