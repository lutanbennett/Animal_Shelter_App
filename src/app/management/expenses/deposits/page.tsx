import Link from "@/components/Link";
import { BackLink } from "@/components/BackLink";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { formatBahtExact, formatDate, todayIso } from "@/lib/format";
import { driveImageUrl } from "@/lib/google/drive-client";
import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import { CloseDeposit } from "./CloseDeposit";
import { dbErrorText } from "@/lib/db-error-text";

type OpenDeposit = {
  bill_id: string;
  supplier_name: string | null;
  bill_date: string | null;
  bill_period: string | null;
  receipt_file_id: string | null;
  deposit: number | string;
  settled: number | string;
  balance: number | string;
  settlements: { bill_id: string; date: string | null; amount: number }[];
};

/**
 * /management/expenses/deposits — deposits not yet settled (#bdpst t4). Its one control is Close deposit (t10). Opened by the same activity as Expenses.
 * open_deposits() asks reports.expenses itself. Links into Bills are drawn only for a login that can open Bills (bills.all).
 */
export default async function OpenDepositsPage() {
  const { perms } = await requirePermission("reports.expenses", "read");
  const { t, locale, region } = await getT();
  const c = t.management.expenses.deposits;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("open_deposits");
  const rows = (data ?? []) as OpenDeposit[];
  const bills = can(perms, "bills.all");
  const today = Date.parse(todayIso());
  // close_deposit() (0554) asks bills.deposit_close, so the control asks the same.
  const canClose = can(perms, "bills.deposit_close");
  const kindsResult = canClose ? await supabase.rpc("deposit_close_kinds") : null;
  const kinds = ((kindsResult?.data ?? []) as { id: string; label: string; parent_label: string | null }[]).map((k) => ({
    id: k.id,
    label: k.parent_label ? `${k.parent_label}: ${k.label}` : k.label,
  }));
  const age = (date: string | null) => (date ? c.days(Math.round((today - Date.parse(date)) / 86_400_000)) : "");
  const dateText = (date: string | null, period: string | null = null) => (date ? formatDate(date, locale) : (period ?? c.noDate));
  const billLink = (id: string, label: string) =>
    bills ? (
      <Link href={`/bills/${id}`} className="text-primary underline">
        {label}
      </Link>
    ) : (
      label
    );

  return (
    <main className="flex flex-1 flex-col gap-4 p-6">
      <BackLink href="/management/expenses">{c.back}</BackLink>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-foreground">{c.title}</h1>
        <p className="text-sm text-muted">{c.subtitle}</p>
      </div>
      {kindsResult?.error && <p className="text-sm text-danger">{await dbErrorText("management.expenses.deposits", kindsResult.error)}</p>}
      {error ? (
        <p className="text-sm text-danger">
          {c.couldntLoad}: {await dbErrorText("management.expenses.deposits", error)}
        </p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted">{c.nothing}</p>
      ) : (
        <>
          <p className="text-lg font-semibold text-foreground">
            {c.total}: {formatBahtExact(rows.reduce((n, r) => n + Number(r.balance), 0), locale, region.currencyCode)}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted">
                  <th className="py-1 pr-3 font-normal">{c.supplier}</th>
                  <th className="py-1 pr-3 font-normal">{c.depositBill}</th>
                  <th className="py-1 pr-3 font-normal">{c.age}</th>
                  <th className="py-1 pr-3 text-right font-normal">{c.amount}</th>
                  <th className="py-1 pr-3 text-right font-normal">{c.settled}</th>
                  <th className="py-1 text-right font-normal">{c.balance}</th>
                  {canClose && <th className="py-1 pl-3 font-normal" />}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.bill_id} className="border-b border-border align-top">
                    <td className="py-1 pr-3">{r.supplier_name ?? c.noSupplier}</td>
                    <td className="py-1 pr-3">
                      <span className="flex flex-col">
                        {billLink(r.bill_id, dateText(r.bill_date, r.bill_period))}
                        {r.receipt_file_id && (
                          <a href={driveImageUrl(r.receipt_file_id)} target="_blank" rel="noreferrer" className="text-primary underline">
                            {c.receipt}
                          </a>
                        )}
                      </span>
                    </td>
                    <td className="py-1 pr-3 whitespace-nowrap">{age(r.bill_date)}</td>
                    <td className="py-1 pr-3 text-right whitespace-nowrap tabular-nums">{formatBahtExact(Number(r.deposit), locale, region.currencyCode)}</td>
                    <td className="py-1 pr-3 text-right tabular-nums">
                      <span className="flex flex-col items-end">
                        <span className="whitespace-nowrap">{formatBahtExact(Number(r.settled), locale, region.currencyCode)}</span>
                        {r.settlements.map((s, i) => (
                          <span key={i} className="whitespace-nowrap text-xs text-muted">
                            {billLink(s.bill_id, dateText(s.date))}: {formatBahtExact(Number(s.amount), locale, region.currencyCode)}
                          </span>
                        ))}
                      </span>
                    </td>
                    <td className="py-1 text-right whitespace-nowrap tabular-nums font-medium">{formatBahtExact(Number(r.balance), locale, region.currencyCode)}</td>
                    {canClose && (
                      <td className="py-1 pl-3 text-right">
                        {Number(r.balance) > 0 && <CloseDeposit billId={r.bill_id} balance={Number(r.balance)} kinds={kinds} />}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}
