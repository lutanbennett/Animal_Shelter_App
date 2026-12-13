"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { writeBill } from "@/lib/bills/save";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { runWriteAction, type ActionResult, type WriteMessages } from "@/lib/action-result";

// PI FAILOVER (D), 2026-11-01: every write here goes through runWriteAction() (docs/decisions/2026-11-01-write-paths-tail-a.md).
// A write added to this file goes through it too, or the page addresses it sits on can never be listed.
/** The words runWriteAction() needs; the same three for every write here. */
const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

export type BillDetails = { amount: string; date: string; note: string };

/** Old job bills only (maintenance_bills): the activity their delete policy asks. */
async function mayBill(): Promise<boolean> {
  const perms = await loadPermissions();
  return !!perms && can(perms, "maintenance.bills");
}

function revalidate(jobId: string) {
  revalidatePath(`/maintenance/${jobId}`);
  revalidatePath("/maintenance");
  revalidatePath("/bills");
  revalidatePath("/bills/list");
  revalidatePath("/management/expenses");
}

/**
 * A bill entered on a job: one bill with one Maintenance line carrying the job, final at once. writeBill() asks
 * bills.all, as save_bill() does. The page then uploads the photo against the bill's id.
 */
export async function addJobBill(jobId: string, input: BillDetails, requestId: string | null): Promise<ActionResult<{ billId: string }>> {
  const { t } = await getT();
  const e = t.maintenance.bills.errors;
  return runWriteAction<{ billId: string }>(
    "maintenance.addJobBill",
    write(t),
    { id: requestId, action: "maintenance.addJobBill", db: await createClient() },
    async () => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(Date.parse(input.date))) return { ok: false, error: e.dateRequired };
      const supabase = await createClient();
      const { data: kind } = await supabase.from("bill_kinds").select("id").eq("key", "maintenance").maybeSingle<{ id: string }>();
      if (!kind) return { ok: false, error: e.failed };
      const result = await writeBill(
        {
          id: "", supplierId: "", supplierLocationId: "", noName: false, date: input.date, precision: "day", amount: input.amount, vat: "", note: input.note.trim(), reason: "",
          lines: [{ kindId: kind.id, description: "", amount: "", vatApplicable: null, vatTyped: "", premisesId: "", accountId: "", coversMonth: "", maintenanceId: jobId, residentId: "", clinicVisitId: "", stockReceiptId: "" }],
        },
        t,
      );
      if (!result.ok) return result;
      revalidate(jobId);
      return { ok: true, billId: result.id };
    },
  );
}

/** Removes a bill and its photo rows; the files stay in Drive's Bills folder, as for an inbox card. */
export async function deleteJobBill(jobId: string, billId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.maintenance.bills.errors;
  return runWriteAction(
    "maintenance.deleteJobBill",
    write(t),
    { id: requestId, action: "maintenance.deleteJobBill", db: await createClient() },
    async () => {
    if (!(await mayBill())) return { ok: false, error: e.notAuthorized };
    const supabase = await createClient();
    const { error: photoError } = await supabase
      .from("attachments")
      .delete()
      .eq("owner_type", "maintenance_bill")
      .eq("owner_id", billId);
    if (photoError) return { ok: false, error: e.failed };
    const { error, count } = await supabase
      .from("maintenance_bills")
      .delete({ count: "exact" })
      .eq("id", billId)
      .eq("maintenance_id", jobId);
    if (error) return { ok: false, error: e.failed };
    if (!count) return { ok: false, error: e.gone };
    revalidate(jobId);
    return { ok: true };
  });
}
