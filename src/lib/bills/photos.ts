import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { driveImageUrl } from "@/lib/google/drive-client";
import type { BillPhoto } from "@/components/BillPhotosSection";

/**
 * The pages filed on the bills whose lines name a visit (#bphfl). Only a bills.all login reads any, which is the database's
 * to decide. Voided bills are left out: the paper goes where the transaction goes.
 */
export async function loadVisitBillPhotos(supabase: SupabaseClient, visitId: string): Promise<BillPhoto[]> {
  const { data, error } = await supabase
    .from("bill_lines")
    .select("bill_id, bills!inner(voided_at)")
    .eq("clinic_visit_id", visitId)
    .is("bills.voided_at", null)
    .returns<{ bill_id: string }[]>();
  if (error) throw new Error(`Could not load the visit's bills: ${error.message}`);
  const ids = [...new Set((data ?? []).map((l) => l.bill_id))];
  return [...(await loadBillPhotos(supabase, "bill", ids)).values()].flat();
}

/** Bill photos on delivery or visit records, grouped by record, in the order they were added. One query for a whole list. */
export async function loadBillPhotos(
  supabase: SupabaseClient,
  ownerType: "stock_receipt" | "stock_delivery" | "clinic_visit" | "bill",
  ownerIds: string[],
): Promise<Map<string, BillPhoto[]>> {
  const byOwner = new Map<string, BillPhoto[]>();
  if (ownerIds.length === 0) return byOwner;
  const { data, error } = await supabase
    .from("attachments")
    .select("id, owner_id, drive_file_id, file_name")
    .eq("owner_type", ownerType)
    // A visit can also carry a doctor's report (0220); only bills are bills.
    .eq("purpose", "bill")
    .in("owner_id", ownerIds)
    .order("uploaded_at", { ascending: true })
    .returns<{ id: string; owner_id: string; drive_file_id: string; file_name: string | null }[]>();
  // A failed query must not read as "no photos" (a wrong column once hid every bill photo).
  if (error) throw new Error(`Could not load bill photos: ${error.message}`);
  for (const a of data ?? []) {
    const list = byOwner.get(a.owner_id) ?? [];
    list.push({ id: a.id, url: driveImageUrl(a.drive_file_id), name: a.file_name ?? "", isPdf: /\.pdf$/i.test(a.file_name ?? "") });
    byOwner.set(a.owner_id, list);
  }
  return byOwner;
}
