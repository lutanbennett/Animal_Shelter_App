import { noteShownFiles } from "@/lib/photos/check-once";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { payerKey, toPayees } from "@/lib/bills/payer";
import { driveImageUrl } from "@/lib/google/drive-client";
import type { BillPhoto } from "@/components/BillPhotosSection";
import { OwedView, type OwedBill, type Remittance } from "./OwedView";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

export const dynamic = "force-dynamic";

/** /bills/owed — what each person is owed for bills they paid, and the repayments made (#stexp, 0553). */
export default async function OwedPage() {
  const { supabase } = await requirePermission("bills.reimburse");
  const { t } = await getT();
  const [owed, past, payees] = await Promise.all([supabase.rpc("bills_owed"), supabase.rpc("bill_remittance_list"), supabase.rpc("bill_payees")]);
  // The two lists leave a sign-in with no display name blank; bill_payees() falls back to its email.
  const names = new Map(toPayees(payees.data).map((p) => [payerKey(p.kind, p.id), p.name]));
  const named = <T extends { payee_kind: string; payee_id: string; payee_name: string | null }>(rows: T[]) =>
    rows.map((row) => ({ ...row, payee_name: row.payee_name ?? names.get(payerKey(row.payee_kind, row.payee_id)) ?? null }));
  const remittances = named((past.data ?? []) as (Remittance & { payee_kind: string; payee_id: string })[]);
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
    slipError = await dbErrorTextOrNull("bills.owed", error);
    await noteShownFiles(supabase, (data ?? []).map((a) => a.drive_file_id), { neverPublic: true });
    for (const a of data ?? []) {
      (slips[a.owner_id] ??= []).push({ id: a.id, url: driveImageUrl(a.drive_file_id), name: a.file_name ?? "", isPdf: /\.pdf$/i.test(a.file_name ?? "") });
    }
  }
  const loadError = await dbErrorTextOrNull("bills.owed", owed.error ?? past.error ?? payees.error ?? slipError);
  return (
    <main className="mx-auto flex w-full min-w-0 max-w-2xl flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t.repayPeople.title}</h1>
        <p className="text-sm text-muted">{t.repayPeople.intro}</p>
      </div>
      {loadError && <p className="text-sm text-danger">{loadError}</p>}
      {!owed.error && <OwedView owed={named((owed.data ?? []) as OwedBill[])} remittances={remittances} slips={slips} />}
    </main>
  );
}
