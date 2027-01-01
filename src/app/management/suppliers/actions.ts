"use server";

import { revalidatePath } from "next/cache";
import { runWriteAction, type ActionResult, type WriteMessages } from "@/lib/action-result";
import { writeRequestIdFrom } from "@/lib/write-requests";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { contactAddressFields } from "@/lib/contacts/contacts";
import { mapLinkLeadsSomewhere } from "@/lib/contacts/map-preview";
import { insertSupplier } from "@/lib/suppliers/create";
import { setSupplierKinds } from "@/lib/suppliers/kinds";
import { duplicateSupplierNameMessage } from "@/lib/suppliers/duplicate-name";
import { parseSupplierDomains } from "@/lib/bills/sender-check";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * Writes to suppliers (0335, 0338). Every action here asks suppliers.directory at edit, the activity the table's own
 * policies ask, and the screen draws each control only when the login holds it. A supplier that real
 * records use is archived; one that nothing uses can be deleted (0685).
 */

const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

const refuse = (error: string) => ({ ok: false as const, error });

export type SupplierFormState = ActionResult<{ success: string; name?: string; kindsFailed?: boolean }> | undefined;

export type SupplierFields = {
  name: string;
  phone: string | null;
  email: string | null;
  lineId: string | null;
  messengerId: string | null;
  whatsapp: string | null;
  address: string | null;
  mapUrl: string | null;
  notes: string | null;
  /** Optional: only the management screen sends it. Checked by the database against the known methods (0369). */
  deliveryMethod?: string;
  /** Domains the supplier emails from, as typed (0550). Left out, they are not touched. */
  emailDomains?: string;
  /** The kinds of bill the supplier issues (0523). Left out, they are not touched. */
  kindIds?: string[];
  /** Treats animals (0566), read by the medicine VAT rule. Left out, it is not touched. */
  isVet?: boolean;
};

function optional(value: FormDataEntryValue | string | null | undefined) {
  const trimmed = typeof value === "string" ? value.trim() : "";
  return trimmed ? trimmed : null;
}

function revalidateSupplierPages(id?: string) {
  revalidatePath("/management/suppliers");
  if (id) revalidatePath(`/suppliers/${id}`);
  // The delivery forms offer live suppliers, the purchasing list and the Shelter Friends order name them.
  revalidatePath("/deliveries");
  revalidatePath("/management/purchasing");
  revalidatePath("/management/shelter-friends");
  // The bill forms order their account lists by the supplier's kinds (#skind).
  revalidatePath("/bills", "layout");
}

export async function createSupplier(_state: SupplierFormState, formData: FormData): Promise<SupplierFormState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("suppliers.createSupplier", write(t), { id: writeRequestIdFrom(formData), action: "suppliers.createSupplier", db: supabase }, async () => {
    if (!can(await loadPermissions(), "suppliers.directory", "edit")) return refuse(t.management.errors.managementAccessRequired);
    const text = (key: string) => {
      const value = formData.get(key);
      return typeof value === "string" ? value : null;
    };
    const created = await insertSupplier(supabase, t, {
      name: text("name"),
      phone: text("phone"),
      email: text("email"),
      lineId: text("lineId"),
      messengerId: text("messengerId"),
      whatsapp: text("whatsapp"),
      address: text("address"),
      mapUrl: text("mapUrl"),
      notes: text("notes"),
      isVet: formData.get("isVet") === "on",
    });
    if (!created.ok) return refuse(created.error);
    // The supplier is saved by now, so a failure here is told as such: refusing would invite a retry that hits its own name.
    const kindsError = await setSupplierKinds(supabase, created.id, formData.getAll("kindIds").map(String));

    revalidateSupplierPages();
    return { ok: true, success: t.management.suppliers.createdSupplier(created.name), name: created.name, kindsFailed: kindsError != null };
  });
}

export async function updateSupplier(id: string, fields: SupplierFields, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("suppliers.updateSupplier", write(t), { id: requestId, action: "suppliers.updateSupplier", db: supabase }, async () => {
    if (!can(await loadPermissions(), "suppliers.directory", "edit")) return refuse(t.management.errors.managementAccessRequired);
    const name = optional(fields.name);
    if (!name) return refuse(t.management.suppliers.errors.nameRequired);
    const place = contactAddressFields(fields.address, fields.mapUrl);
    if (!place.ok) return refuse(t.management.contacts.errors[place.error]);

    // A new or changed Map link must lead to a place; one already saved is left alone, so fixing a phone number never
    // stalls on an old link (as for contacts).
    if (place.map_url) {
      const { data: current, error: currentError } = await supabase
        .from("suppliers")
        .select("map_url")
        .eq("id", id)
        .limit(1)
        .returns<{ map_url: string | null }[]>();
      if (currentError) return refuse(await dbErrorText("management.suppliers", currentError));
      if (current?.[0]?.map_url !== place.map_url && !(await mapLinkLeadsSomewhere(place.map_url))) {
        return refuse(t.management.contacts.errors.mapUrlDead);
      }
    }

    const domains = fields.emailDomains === undefined ? null : parseSupplierDomains(fields.emailDomains);
    if (domains && !domains.ok) return refuse(t.management.suppliers.emailDomains[domains.reason](domains.value));

    const { data, error } = await supabase
      .from("suppliers")
      .update({
        name,
        phone: optional(fields.phone),
        email: optional(fields.email),
        line_id: optional(fields.lineId),
        messenger_id: optional(fields.messengerId),
        whatsapp: optional(fields.whatsapp),
        address: place.address,
        map_url: place.map_url,
        notes: optional(fields.notes),
        ...(domains ? { email_domains: domains.domains } : {}),
        ...(fields.isVet === undefined ? {} : { is_vet: fields.isVet }),
        ...(fields.deliveryMethod ? { delivery_method: fields.deliveryMethod } : {}),
      })
      .eq("id", id)
      .select("id");
    if (error) return refuse((await duplicateSupplierNameMessage(supabase, t, name, error, id)) ?? (await dbErrorText("management.suppliers", error)));
    // An update that matches nothing (RLS, or a supplier gone) is not an error to PostgREST.
    if (!data?.length) return refuse(t.management.suppliers.errors.notFound);
    if (fields.kindIds) {
      const kindsError = await setSupplierKinds(supabase, id, fields.kindIds);
      if (kindsError) return refuse(`${t.management.suppliers.kinds.notSaved} ${kindsError}`);
    }
    revalidateSupplierPages(id);
    return { ok: true };
  });
}

/**
 * Archives a supplier: kept, with every delivery naming it, but out of the delivery forms' pickers. The way to "remove"
 * one: there is no delete. Only a live row is archived, so a second click cannot overwrite who archived it and when.
 */
export async function archiveSupplier(id: string, reason: string | null, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("suppliers.archiveSupplier", write(t), { id: requestId, action: "suppliers.archiveSupplier", db: supabase }, async () => {
    if (!can(await loadPermissions(), "suppliers.directory", "edit")) return refuse(t.management.errors.managementAccessRequired);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from("suppliers")
      .update({ archived_at: new Date().toISOString(), archived_by: user?.id ?? null, archive_reason: optional(reason) })
      .eq("id", id)
      .is("archived_at", null)
      .select("id");
    if (error) return refuse(await dbErrorText("management.suppliers", error));
    if (!data?.length) return refuse(t.management.suppliers.archive.alreadyArchived);
    revalidateSupplierPages(id);
    return { ok: true };
  });
}

/** Restores an archived supplier. The three archive columns clear together, as for contacts. */
export async function restoreSupplier(id: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("suppliers.restoreSupplier", write(t), { id: requestId, action: "suppliers.restoreSupplier", db: supabase }, async () => {
    if (!can(await loadPermissions(), "suppliers.directory", "edit")) return refuse(t.management.errors.managementAccessRequired);
    const { data, error } = await supabase
      .from("suppliers")
      .update({ archived_at: null, archived_by: null, archive_reason: null })
      .eq("id", id)
      .not("archived_at", "is", null)
      .select("id");
    if (error) return refuse(await dbErrorText("management.suppliers", error));
    if (!data?.length) return refuse(t.management.suppliers.archive.notArchived);
    revalidateSupplierPages(id);
    return { ok: true };
  });
}

export type RememberedNameState = ActionResult<{ deleted: true }> | undefined;

/**
 * Forget one remembered supplier name (Remembered names page, #lrnnm t5). Asks suppliers.directory at edit, the activity the
 * delete policy on supplier_payees asks (0573). A name the Bills slip attach saved can be forgotten; the next attach saves it again.
 */
export async function deleteRememberedName(_state: RememberedNameState, formData: FormData): Promise<RememberedNameState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("suppliers.deleteRememberedName", write(t), { id: writeRequestIdFrom(formData), action: "suppliers.deleteRememberedName", db: supabase }, async () => {
    if (!can(await loadPermissions(), "suppliers.directory", "edit")) return refuse(t.management.errors.managementAccessRequired);
    const id = String(formData.get("id") ?? "");
    if (!id) return refuse(t.management.suppliers.remembered.gone);
    const { error, count } = await supabase.from("supplier_payees").delete({ count: "exact" }).eq("id", id);
    if (error) return refuse(`${t.bills.errors.failed}: ${await dbErrorText("management.suppliers", error)}`);
    if (!count) return refuse(t.management.suppliers.remembered.gone);
    revalidatePath("/management/suppliers/remembered-names");
    revalidatePath("/bills", "layout");
    return { ok: true as const, deleted: true as const };
  });
}

/** Forget a remembered animal name. Asks resident.record at edit, which resident_names' own policies ask (0602). */
export async function deleteRememberedResidentName(_state: RememberedNameState, formData: FormData): Promise<RememberedNameState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("suppliers.deleteRememberedResidentName", write(t), { id: writeRequestIdFrom(formData), action: "suppliers.deleteRememberedResidentName", db: supabase }, async () => {
    if (!can(await loadPermissions(), "resident.record", "edit")) return refuse(t.management.errors.managementAccessRequired);
    const id = String(formData.get("id") ?? "");
    if (!id) return refuse(t.management.suppliers.remembered.gone);
    const { error, count } = await supabase.from("resident_names").delete({ count: "exact" }).eq("id", id);
    if (error) return refuse(`${t.bills.errors.failed}: ${await dbErrorText("management.suppliers", error)}`);
    if (!count) return refuse(t.management.suppliers.remembered.gone);
    revalidatePath("/management/suppliers/remembered-names");
    return { ok: true as const, deleted: true as const };
  });
}

/**
 * Confirm one animal name by hand (#lrnnm t6): the printed name a person types for one resident, saved as source 'typed'.
 * Asks resident.record at edit, which resident_names' insert policy asks (0602). A name already held for that animal counts as done.
 */
export async function addRememberedResidentName(_state: RememberedNameState, formData: FormData): Promise<RememberedNameState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("suppliers.addRememberedResidentName", write(t), { id: writeRequestIdFrom(formData), action: "suppliers.addRememberedResidentName", db: supabase }, async () => {
    if (!can(await loadPermissions(), "resident.record", "edit")) return refuse(t.management.errors.managementAccessRequired);
    const name = String(formData.get("name") ?? "").trim();
    const residentId = String(formData.get("resident_id") ?? "");
    if (!name || !residentId) return refuse(t.management.suppliers.remembered.addMissing);
    const { error } = await supabase.from("resident_names").insert({ printed_name: name, resident_id: residentId, source: "typed" });
    if (error && error.code !== "23505") return refuse(`${t.bills.errors.failed}: ${await dbErrorText("management.suppliers", error)}`);
    revalidatePath("/management/suppliers/remembered-names");
    return { ok: true as const, deleted: true as const };
  });
}

/** Confirm one stock name by hand (#lrnnm t6): the name a delivery line prints for one diet ingredient. Asks stock.delivery or stock.purchasing (0602 policies). */
export async function addRememberedStockName(_state: RememberedNameState, formData: FormData): Promise<RememberedNameState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("suppliers.addRememberedStockName", write(t), { id: writeRequestIdFrom(formData), action: "suppliers.addRememberedStockName", db: supabase }, async () => {
    const perms = await loadPermissions();
    if (!can(perms, "stock.delivery") && !can(perms, "stock.purchasing")) return refuse(t.management.errors.managementAccessRequired);
    const name = String(formData.get("name") ?? "").trim();
    const dietTypeId = String(formData.get("diet_type_id") ?? "");
    if (!name || !dietTypeId) return refuse(t.management.suppliers.remembered.addMissing);
    const { error } = await supabase.from("stock_item_names").insert({ printed_name: name, item_kind: "diet_type", diet_type_id: dietTypeId, source: "typed" });
    if (error && error.code !== "23505") return refuse(`${t.bills.errors.failed}: ${await dbErrorText("management.suppliers", error)}`);
    revalidatePath("/management/suppliers/remembered-names");
    return { ok: true as const, deleted: true as const };
  });
}

/** Forget a remembered stock name. Same cards as adding one. */
export async function deleteRememberedStockName(_state: RememberedNameState, formData: FormData): Promise<RememberedNameState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("suppliers.deleteRememberedStockName", write(t), { id: writeRequestIdFrom(formData), action: "suppliers.deleteRememberedStockName", db: supabase }, async () => {
    const perms = await loadPermissions();
    if (!can(perms, "stock.delivery") && !can(perms, "stock.purchasing")) return refuse(t.management.errors.managementAccessRequired);
    const id = String(formData.get("id") ?? "");
    if (!id) return refuse(t.management.suppliers.remembered.gone);
    const { error, count } = await supabase.from("stock_item_names").delete({ count: "exact" }).eq("id", id);
    if (error) return refuse(`${t.bills.errors.failed}: ${await dbErrorText("management.suppliers", error)}`);
    if (!count) return refuse(t.management.suppliers.remembered.gone);
    revalidatePath("/management/suppliers/remembered-names");
    return { ok: true as const, deleted: true as const };
  });
}

/** The shared favourite (#spfav). Asks what suppliers_favourite_guard asks; the row is read back, as a refused update changes nothing. */
export async function setSupplierFavourite(id: string, favourite: boolean, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("suppliers.setSupplierFavourite", write(t), { id: requestId, action: "suppliers.setSupplierFavourite", db: supabase }, async () => {
    if (!can(await loadPermissions(), "suppliers.directory", "edit")) return refuse(t.management.errors.managementAccessRequired);
    const { data, error } = await supabase.from("suppliers").update({ is_favourite: favourite }).eq("id", id).select("id");
    if (error) return refuse(await dbErrorText("management.suppliers", error));
    if (!data?.length) return refuse(t.management.suppliers.errors.notFound);
    revalidatePath("/management/suppliers");
    return { ok: true };
  });
}

/** What real records use a supplier (0685), asked before offering to delete it. */
export async function supplierDeleteBlockers(id: string): Promise<{ ok: true; blockers: { kind: string; n: number }[] } | { ok: false; error: string }> {
  const { t } = await getT();
  const supabase = await createClient();
  if (!can(await loadPermissions(), "suppliers.directory", "edit")) return refuse(t.management.errors.managementAccessRequired);
  const { data, error } = await supabase.rpc("supplier_delete_blockers", { p_id: id });
  if (error) return refuse(await dbErrorText("management.suppliers", error));
  return { ok: true, blockers: ((data ?? []) as { kind: string; n: number }[]).map((r) => ({ kind: r.kind, n: Number(r.n) })) };
}

/** Deletes a supplier nothing uses. The database refuses one that is used (suppliers.delete_blocked), whatever the screen showed. */
export async function deleteSupplier(id: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("suppliers.deleteSupplier", write(t), { id: requestId, action: "suppliers.deleteSupplier", db: supabase }, async () => {
    if (!can(await loadPermissions(), "suppliers.directory", "edit")) return refuse(t.management.errors.managementAccessRequired);
    const { data, error } = await supabase.from("suppliers").delete().eq("id", id).select("id");
    if (error) return refuse(await dbErrorText("management.suppliers", error));
    if (!data?.length) return refuse(t.management.suppliers.errors.notFound);
    revalidateSupplierPages();
    return { ok: true };
  });
}
