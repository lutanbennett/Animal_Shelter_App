import Link from "@/components/Link";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { loadBillFormOptions } from "@/lib/bills/form-options";
import { BillForm } from "../list/BillForm";

/**
 * /bills/new — the bill entry form (#fmspl t1), split off /bills/list. The list stays at /bills/list.
 * Asks bills.all, the activity saveBill (bills/list/actions.ts) and save_bill() ask.
 */
export default async function NewBillPage({ searchParams }: { searchParams: Promise<{ visit?: string }> }) {
  const query = await searchParams;
  const { supabase, perms } = await requirePermission("bills.all");
  const { t, locale } = await getT();
  const b = t.bills.entry;
  const form = await loadBillFormOptions(supabase, perms, locale, query.visit ? [query.visit] : []);
  const options = form.options;
  // A visit a bill may not name (cancelled, another shelter's, a wrong address) leaves the ordinary empty form.
  const fromVisit = options.visits.some((v) => v.id === query.visit) ? query.visit : undefined;
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t.nav.billsNew}</h1>
        <p className="text-sm text-muted">{b.subtitle}</p>
      </div>
      {form.error && <p className="text-sm text-danger">{form.error}</p>}
      <div className="flex flex-wrap gap-4">
        <Link href="/bills" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">{t.bills.general.backToBills}</Link>
        <Link href="/bills/list" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">{t.nav.billsScreen}</Link>
      </div>
      {/* Keyed so arriving from another visit starts the form afresh. */}
      <BillForm key={fromVisit ?? "new"} options={options} fromVisit={fromVisit} />
    </main>
  );
}
