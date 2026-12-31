"use server";

import { revalidatePath } from "next/cache";
import { runWriteAction, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { contactAddressFields } from "@/lib/contacts/contacts";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * Writes to supplier_locations (0510). Every action asks suppliers.directory at edit, the activity the table's insert and
 * update policies ask. There is no delete: a branch is archived, because a bill account can point at it.
 */

export type BranchInput = { name: string; branchCode: string; suburb: string; address: string; mapUrl: string; phone: string };

const blank = (v: string) => (v.trim() ? v.trim() : null);

async function wrapped(action: string, requestId: string | null, body: (t: Awaited<ReturnType<typeof getT>>["t"], db: Awaited<ReturnType<typeof createClient>>) => Promise<ActionResult>) {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction(
    action,
    { somethingWentWrong: t.common.somethingWentWrong, saveUnknown: t.common.saveUnknown, reloadToSave: t.common.reloadToSave },
    { id: requestId, action, db: supabase },
    async () => {
      if (!can(await loadPermissions(), "suppliers.directory", "edit")) return { ok: false as const, error: t.management.errors.managementAccessRequired };
      return body(t, supabase);
    },
  );
}

export async function addBranch(supplierId: string, input: BranchInput, requestId: string | null): Promise<ActionResult> {
  return wrapped("suppliers.addBranch", requestId, async (t, supabase) => {
    const b = t.management.suppliers.branches;
    const name = blank(input.name);
    if (!name) return { ok: false, error: b.nameRequired };
    const place = contactAddressFields(blank(input.address), blank(input.mapUrl));
    if (!place.ok) return { ok: false, error: t.management.contacts.errors[place.error] };
    const { error } = await supabase.from("supplier_locations").insert({
      supplier_id: supplierId,
      name,
      branch_code: blank(input.branchCode),
      suburb: blank(input.suburb),
      address: place.address,
      map_url: place.map_url,
      phone: blank(input.phone),
    });
    if (error) return { ok: false, error: error.code === "23505" ? b.duplicateCode : await dbErrorText("management.suppliers.id.branches", error) };
    revalidatePath(`/management/suppliers/${supplierId}/branches`);
    return { ok: true };
  });
}

export async function setBranchArchived(supplierId: string, id: string, archived: boolean, requestId: string | null): Promise<ActionResult> {
  return wrapped("suppliers.setBranchArchived", requestId, async (t, supabase) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from("supplier_locations")
      .update(archived ? { archived_at: new Date().toISOString(), archived_by: user?.id ?? null } : { archived_at: null, archived_by: null, archive_reason: null })
      .eq("id", id)
      .select("id");
    if (error) return { ok: false, error: await dbErrorText("management.suppliers.id.branches", error) };
    if (!data?.length) return { ok: false, error: t.management.suppliers.branches.notFound };
    revalidatePath(`/management/suppliers/${supplierId}/branches`);
    return { ok: true };
  });
}
