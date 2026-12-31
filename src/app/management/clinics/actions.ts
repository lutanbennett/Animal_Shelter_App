"use server";

import { revalidatePath } from "next/cache";
import { labelValuesFromForm, withLabelValues, type LabelValues, readCurrentLabels } from "@/lib/i18n/labels";
import { runWriteAction, type ActionResult, type WriteMessages } from "@/lib/action-result";
import { writeRequestIdFrom } from "@/lib/write-requests";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { type Labels } from "@/lib/i18n/labels";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { can } from "@/lib/permissions/can";
import { contactAddressFields } from "@/lib/contacts/contacts";
import { mapLinkLeadsSomewhere } from "@/lib/contacts/map-preview";
import { duplicateSupplierNameMessage, isDuplicateSupplierName } from "@/lib/suppliers/duplicate-name";
import { loadPermissions } from "@/lib/permissions/load";
import { dbErrorText, dbErrorTextOrNull } from "@/lib/db-error-text";
import { dbErrorText } from "@/lib/db-error-text";

/** The words runWriteAction() needs; the same three for every write here. */
const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

const refuse = (error: string) => ({ ok: false as const, error });

export type ClinicFormState = ActionResult<{ success: string }> | undefined;

export type ClinicFields = {
  name: string;
  /** Optional (0166): most clinic names are proper names and read the same in Thai. */
  nameLabels: LabelValues;
  phone: string | null;
  address: string | null;
  mapUrl: string | null;
  notes: string | null;
};

function optional(value: FormDataEntryValue | string | null | undefined) {
  const trimmed = typeof value === "string" ? value.trim() : "";
  return trimmed ? trimmed : null;
}

function revalidateClinicPages(id?: string) {
  revalidatePath("/management/clinics");
  revalidatePath("/clinics");
  if (id) revalidatePath(`/clinics/${id}`);
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** A clinic is a supplier row with is_vet ticked (0564); the Thai name and notes are on its details row. */
async function writeDetails(supabase: Supabase, id: string, nameLabels: LabelValues, notes: string | null) {
  // Merge the Thai into the row's own labels so any other language already there survives.
  const current = await readCurrentLabels(supabase.from("supplier_clinic_details").select("labels").eq("supplier_id", id).maybeSingle<{ labels: Labels }>());
  if (current.error) return current.error;
  const { error } = await supabase
    .from("supplier_clinic_details")
    .upsert({ supplier_id: id, labels: withLabelValues(current.labels, "name", nameLabels), notes }, { onConflict: "supplier_id" });
  return await dbErrorTextOrNull("management.clinics", error);
}

async function checkedPlace(t: Dictionary, address: string | null, mapUrl: string | null) {
  const place = contactAddressFields(address, mapUrl);
  if (!place.ok) return { error: t.management.contacts.errors[place.error] };
  if (place.map_url && !(await mapLinkLeadsSomewhere(place.map_url))) return { error: t.management.contacts.errors.mapUrlDead };
  return { address: place.address, map_url: place.map_url };
}

export async function createClinic(
  _state: ClinicFormState,
  formData: FormData,
): Promise<ClinicFormState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("clinics.createClinic", write(t), { id: writeRequestIdFrom(formData), action: "clinics.createClinic", db: supabase }, async () => {
    const perms = await loadPermissions();
    if (!can(perms, "clinics.list")) return refuse(t.management.errors.managementAccessRequired);
    const name = optional(formData.get("name"));
    if (!name) return refuse(t.management.vets.errors.nameRequired);
    const place = await checkedPlace(t, optional(formData.get("address")), optional(formData.get("mapUrl")));
    if ("error" in place) return refuse(place.error as string);
    const phone = optional(formData.get("phone"));

    let id: string | undefined;
    let wasSupplier = false;
    const inserted = await supabase
      .from("suppliers")
      .insert({ name, is_vet: true, phone, address: place.address, map_url: place.map_url })
      .select("id")
      .returns<{ id: string }[]>();
    if (inserted.error) {
      if (!isDuplicateSupplierName(inserted.error)) return refuse(await dbErrorText("management.clinics", inserted.error));
      // The name is an organisation already on the books. Ticking it as a clinic is the Suppliers card's to do
      // (the database refuses anyone else), so a clinics-only login is told who can.
      if (!can(perms, "suppliers.directory")) return refuse(t.management.vets.errors.nameIsSupplier(name));
      const escaped = name.replace(/[\\%_]/g, (c) => `\\${c}`);
      const holder = await supabase
        .from("suppliers")
        .select("id, name, is_vet, archived_at")
        .ilike("name", `%${escaped}%`)
        .limit(20)
        .returns<{ id: string; name: string; is_vet: boolean; archived_at: string | null }[]>();
      const found = (holder.data ?? []).find((r) => r.name.trim().toLowerCase() === name.toLowerCase());
      if (!found || found.is_vet || found.archived_at) {
        return refuse((await duplicateSupplierNameMessage(supabase, t, name, inserted.error)) ?? (await dbErrorText("management.clinics", inserted.error)));
      }
      const flagged = await supabase.from("suppliers").update({ is_vet: true }).eq("id", found.id);
      if (flagged.error) return refuse(await dbErrorText("management.clinics", flagged.error));
      id = found.id;
      wasSupplier = true;
    } else {
      id = inserted.data?.[0]?.id;
    }
    if (!id) return refuse(t.management.vets.errors.notFound);

    const failed = await writeDetails(supabase, id, labelValuesFromForm(formData, "name"), optional(formData.get("notes")));
    if (failed) return refuse(failed);

    revalidateClinicPages();
    revalidatePath("/management/suppliers");
    return { ok: true, success: wasSupplier ? t.management.vets.flaggedSupplier(name) : t.management.vets.createdVet(name) };
  });
}

export async function updateClinic(id: string, fields: ClinicFields, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("clinics.updateClinic", write(t), { id: requestId, action: "clinics.updateClinic", db: supabase }, async () => {
    if (!can(await loadPermissions(), "clinics.list")) return refuse(t.management.errors.managementAccessRequired);
    const name = optional(fields.name);
    if (!name) return refuse(t.management.vets.errors.nameRequired);
    const place = await checkedPlace(t, optional(fields.address), optional(fields.mapUrl));
    if ("error" in place) return refuse(place.error as string);

    const { data, error } = await supabase
      .from("suppliers")
      .update({ name, phone: optional(fields.phone), address: place.address, map_url: place.map_url })
      .eq("id", id)
      .eq("is_vet", true)
      .select("id");
    if (error) return refuse((await duplicateSupplierNameMessage(supabase, t, name, error, id)) ?? (await dbErrorText("management.clinics", error)));
    if (!data?.length) return refuse(t.management.vets.errors.notFound);
    const failed = await writeDetails(supabase, id, fields.nameLabels, optional(fields.notes));
    if (failed) return refuse(failed);
    revalidateClinicPages(id);
    revalidatePath("/management/suppliers");
    return { ok: true };
  });
}

/** Takes the clinic tick off; the organisation stays in Suppliers. Refused while any visit or doctor names it. */
export async function removeClinic(id: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("clinics.removeClinic", write(t), { id: requestId, action: "clinics.removeClinic", db: supabase }, async () => {
    if (!can(await loadPermissions(), "clinics.list")) return refuse(t.management.errors.managementAccessRequired);

    // Say why up front instead of surfacing the foreign-key error: the visits are the resident's medical record.
    const [visits, doctors] = await Promise.all([
      supabase.from("clinic_visits").select("id", { count: "exact", head: true }).eq("clinic_id", id),
      supabase.from("doctor_clinics").select("doctor_id", { count: "exact", head: true }).eq("clinic_id", id),
    ]);
    const failed = visits.error ?? doctors.error;
    if (failed) return refuse(await dbErrorText("management.clinics", failed));
    if (visits.count) return refuse(t.management.vets.errors.hasVisits(visits.count));
    if (doctors.count) return refuse(t.management.vets.errors.hasDoctors(doctors.count));

    const { error } = await supabase.rpc("remove_clinic", { p_id: id });
    if (error) return refuse(error.code === "23503" ? t.management.vets.errors.hasRecords : await dbErrorText("management.clinics", error));
    revalidateClinicPages(id);
    revalidatePath("/management/suppliers");
    return { ok: true };
  });
}
