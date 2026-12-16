import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { driveImageUrl } from "@/lib/google/drive-client";
import type { BillPhoto } from "@/components/BillPhotosSection";

/**
 * The pages filed on the bills whose lines name a visit (#bphfl). Only a bills.all login reads any, which is the database's
 * to decide. Voided bills are left out: the paper goes where the transaction goes.
 */
export async function loadVisitBillPhotos(supabase: SupabaseClient, visitId: string): Promise<BillPhoto[]> {
  // Which bills name the visit is answered by a function that returns ids and nothing else (0541): bill_lines is bills.all's.
  const { data, error } = await supabase.rpc("visit_bill_ids", { p_visit: visitId });
  if (error) throw new Error(`Could not load the visit's bills: ${error.message}`);
  const ids = [...new Set((data as string[] | null) ?? [])];
  // Two bills for one visit each carry their own pointer at the one invoice (0545), so a page is shown once however many bills hold it.
  const seen = new Set<string>();
  return [...(await loadBillPhotos(supabase, "bill", ids)).values()].flat().filter((p) => !seen.has(p.url) && !!seen.add(p.url));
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
