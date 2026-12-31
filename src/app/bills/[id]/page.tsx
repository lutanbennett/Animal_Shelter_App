import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { BillOptionsProvider } from "../list/BillOptions";
import { BILL_COLUMNS, loadBillCards, type Bill, type LabelledBill } from "../list/bill-card";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

const LABEL_COLUMNS = "id, supplier_id, no_name_on_receipt, amount, bill_date, bill_period, date_precision, voided_at";

/**
 * /bills/<id> — one bill (#blrow t1): its card (../list/bill-card.tsx), with everything that can be done to the bill.
 * `back` is the list's query string, so the back link keeps the filters.
 * Asks bills.all, as the list does; the card asks bills.correct for Change, Void and no invoice.
 */
export default async function BillPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ back?: string }> }) {
  const { id } = await params;
  const { back } = await searchParams;
  const { supabase, perms } = await requirePermission("bills.all");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  const { t, locale, region } = await getT();

  const found = await supabase.from("bills").select(BILL_COLUMNS).eq("id", id).returns<Bill[]>();
  const bill = found.data?.[0];
  if (!bill && !found.error) notFound();

  // "It repeats this one" offers the newest bills and this supplier's own, where a repeat is likeliest; the one already named is added too.
  const newest = () => supabase.from("bills").select(LABEL_COLUMNS).order("bill_date", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).limit(50);
  const [recent, sameSupplier, kept] = bill
    ? await Promise.all([
        newest().is("voided_at", null).returns<LabelledBill[]>(),
        bill.supplier_id ? newest().is("voided_at", null).eq("supplier_id", bill.supplier_id).returns<LabelledBill[]>() : null,
        bill.duplicate_of ? supabase.from("bills").select(LABEL_COLUMNS).eq("id", bill.duplicate_of).returns<LabelledBill[]>() : null,
      ])
    : [null, null, null];
  const labelled = [...new Map([...(sameSupplier?.data ?? []), ...(recent?.data ?? []), ...(kept?.data ?? [])].map((x) => [x.id, x])).values()];

  const loaded = bill ? await loadBillCards({ supabase, perms, t, locale, region }, [bill], labelled) : null;
  const loadError = await dbErrorTextOrNull("bills.id", found.error ?? recent?.error ?? sameSupplier?.error ?? kept?.error ?? loaded?.error);

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold text-foreground">{t.bills.entry.onePageTitle}</h1>
      {loadError && <p className="text-sm text-danger">{loadError}</p>}
      <Link href={back ? `/bills/list?${new URLSearchParams(back)}` : "/bills/list"} className="inline-flex min-h-11 w-fit items-center text-sm font-medium text-primary hover:underline">
        {t.bills.entry.backToList}
      </Link>
      {bill && loaded && (
        <BillOptionsProvider options={loaded.options} others={labelled.filter((o) => !o.voided_at).map((o) => ({ id: o.id, label: loaded.labelOf(o) }))}>
          <ul className="flex flex-col gap-3">{loaded.card(bill)}</ul>
        </BillOptionsProvider>
      )}
    </main>
  );
}
