import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { driveImageUrl } from "@/lib/google/drive-client";
import type { BillPhoto } from "@/components/BillPhotosSection";
import { OwedView, type OwedBill, type Remittance } from "./OwedView";

export const dynamic = "force-dynamic";

/** /bills/owed — what each person is owed for bills they paid, and the repayments made (#stexp, 0553). */
export default async function OwedPage() {
  const { supabase } = await requirePermission("bills.reimburse");
  const { t } = await getT();
  const [owed, past] = await Promise.all([supabase.rpc("bills_owed"), supabase.rpc("bill_remittance_list")]);
  const remittances = (past.data ?? []) as Remittance[];
  const slips: Record<string, BillPhoto[]> = {};
  let slipError: string | null = null;
  if (remittances.length > 0) {
    const { data, error } = await supabase
      .from("attachments")
      .select("id, owner_id, drive_file_id, file_name")
      .eq("owner_type", "bill_remittance")
      .in("owner_id", remittances.map((r) => r.id))
      .order("uploaded_at", { ascending: true })
      .returns<{ id: string; owner_id: string; drive_file_id: string; file_name: string | null }[]>();
    slipError = error?.message ?? null;
    for (const a of data ?? []) {
      (slips[a.owner_id] ??= []).push({ id: a.id, url: driveImageUrl(a.drive_file_id), name: a.file_name ?? "", isPdf: /\.pdf$/i.test(a.file_name ?? "") });
    }
  }
  const loadError = owed.error?.message ?? past.error?.message ?? slipError;
  return (
    <main className="mx-auto flex w-full min-w-0 max-w-2xl flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t.repayPeople.title}</h1>
        <p className="text-sm text-muted">{t.repayPeople.intro}</p>
      </div>
      {loadError && <p className="text-sm text-danger">{loadError}</p>}
      {!owed.error && <OwedView owed={(owed.data ?? []) as OwedBill[]} remittances={remittances} slips={slips} />}
    </main>
  );
}
