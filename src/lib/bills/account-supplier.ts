import "server-only";
import { createClient } from "@/lib/supabase/server";

/** The supplier and branch a bill account belongs to, "" for each when the account is not matched to a branch. */
export async function supplierOfAccount(accountId: string): Promise<{ supplierId: string; supplierLocationId: string }> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("bill_accounts")
    .select("supplier_location:supplier_locations(id, supplier_id)")
    .eq("id", accountId)
    .maybeSingle<{ supplier_location: { id: string; supplier_id: string } | null }>();
  return { supplierId: data?.supplier_location?.supplier_id ?? "", supplierLocationId: data?.supplier_location?.id ?? "" };
}
