import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { formatBaht, formatDate, formatMonth, todayIso } from "@/lib/format";
import { driveImageUrl } from "@/lib/google/drive-client";
import { requirePermission } from "@/lib/permissions/require";
import { expenseYear } from "@/lib/bills/expense-year";

type ExpenseRow = {
  source: string;
  row_id: string;
  bill_date: string;
  kind_id: string;
  kind_label: string | null;
  parent_label: string | null;
  amount: number | string;
  covers_month: string | null;
  note: string | null;
  receipt_file_id: string | null;
  receipt_count: number;
};

/**
 * Management → Expenses: what the shelter has spent, by type and by month, each line linking to its receipt. For an outside
 * accountant (docs/decisions/2026-11-05-accountant-card-expenses.md). It READS ONLY: there is no control on this page that
 * changes anything, so there is nothing to gate beyond the page itself. The figures come from expense_report() (0317), which asks
 * reports.expenses at read in the database, because the bill tables are readable only to the activities that write them.
 * Grouped on the date printed on the bill; fixed outgoings (a forecast) and money received are not read.
 */
export default async function ExpensesPage(props: PageProps<"/management/expenses">) {
  await requirePermission("reports.expenses", "read");
  const { t, locale } = await getT();
  const c = t.management.expenses;
  const searchParams = await props.searchParams;

  const thisYear = Number(todayIso().slice(0, 4));
  const year = expenseYear(searchParams.year);

  const supabase = await createClient();
  const [report, waiting, lessPrecise, monthOnly] = await Promise.all([
    supabase.rpc("expense_report", { p_from: `${year}-01-01`, p_to: `${year}-12-31` }),
    supabase.rpc("expense_waiting_count"),
    // Bills whose date is only a month, only a year or unreadable (0511) are not in expense_report, which filters on a day. This
    // asks for them so they are shown as undated rather than absent. The function is proposed in
    // docs/decisions/2026-12-10-bill-date-precision-app.md and may not exist yet: that is reported, never hidden.
    supabase.rpc("expense_less_precise", { p_from: `${year}-01-01`, p_to: `${year}-12-31` }),
    // Bills dated only to a month (0515) ARE counted, in their month, and marked so the page never implies a day it does not know.
    supabase.rpc("expense_month_only", { p_from: `${year}-01-01`, p_to: `${year}-12-31` }),
  ]);
  const failed = report.error ?? waiting.error;
  const rows = ((report.data ?? []) as ExpenseRow[]).map((r) => ({ ...r, amountNum: Number(r.amount) }));
  const waitingCount = typeof waiting.data === "number" ? waiting.data : 0;
  const lessPreciseRows = lessPrecise.error ? null : ((lessPrecise.data ?? []) as { date_precision: string; bills: number; total: number | string }[]);
  // If 0515 is not applied the month-only bills are not counted, so the notice below keeps listing them as left out.
  const monthOnlyRows = monthOnly.error
    ? null
    : ((monthOnly.data ?? []) as { bill_month: string; kind_label: string | null; parent_label: string | null; bills: number; total: number | string }[]).map((r) => ({
        ...r,
        key: r.bill_month.slice(0, 7),
        label: r.parent_label ? `${r.parent_label} › ${r.kind_label}` : (r.kind_label ?? ""),
        totalNum: Number(r.total),
      }));
  const howLabel: Record<string, string> = { month: c.howMonth, year: c.howYear, none: c.howNone };

  // A vet visit has no bill type (clinic_visits has no kind_id); every visit is the one type, Veterinary (Lutan, 2026-11-05).
  const typeLabel = (r: ExpenseRow) => r.source === "clinic_visit" ? c.veterinary : (r.parent_label ? `${r.parent_label} › ${r.kind_label}` : (r.kind_label ?? ""));

  const monthOnlyBills = (monthOnlyRows ?? []).reduce((n, r) => n + Number(r.bills), 0);
  const monthOnlySum = (monthOnlyRows ?? []).reduce((n, r) => n + r.totalNum, 0);
  const total = rows.reduce((sum, r) => sum + r.amountNum, 0) + monthOnlySum;
  const byType = new Map<string, { sum: number; n: number }>();
  const byMonth = new Map<string, typeof rows>();
  for (const r of rows) {
    const k = typeLabel(r);
    const cur = byType.get(k) ?? { sum: 0, n: 0 };
    byType.set(k, { sum: cur.sum + r.amountNum, n: cur.n + 1 });
    const m = r.bill_date.slice(0, 7);
    byMonth.set(m, [...(byMonth.get(m) ?? []), r]);
  }
  for (const r of monthOnlyRows ?? []) {
    const cur = byType.get(r.label) ?? { sum: 0, n: 0 };
    byType.set(r.label, { sum: cur.sum + r.totalNum, n: cur.n + Number(r.bills) });
    if (!byMonth.has(r.key)) byMonth.set(r.key, []);
  }
  const typeRows = [...byType.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const months = [...byMonth.keys()].sort().reverse();

  const receiptCell = (r: ExpenseRow) =>
    r.source === "clinic_visit" ? (
      <span className="text-muted">{c.onVisitRecord}</span>
    ) : r.receipt_file_id ? (
      <span className="flex items-center gap-2">
        <a href={driveImageUrl(r.receipt_file_id)} target="_blank" rel="noreferrer" className="text-primary underline">
          {c.receipt}
        </a>
        {r.receipt_count > 1 && <span className="text-xs text-muted">{c.moreReceipts(r.receipt_count - 1)}</span>}
      </span>
    ) : (
      <span className="text-muted">{c.noReceipt}</span>
    );

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-foreground">{c.title}</h1>
        <p className="text-sm text-muted">{c.subtitle}</p>
      </div>

      <nav className="flex items-center gap-3 text-sm" aria-label={c.year}>
        <Link href={`/management/expenses?year=${year - 1}`} className="text-primary underline">
          {c.previousYear}
        </Link>
        <span className="font-medium text-foreground">
          {c.year} {year}
        </span>
        {year < thisYear && (
          <Link href={`/management/expenses?year=${year + 1}`} className="text-primary underline">
            {c.nextYear}
          </Link>
        )}
      </nav>

      {/* A file download from a route handler: a plain link, not client routing. */}
      <a href={`/management/expenses/export?year=${year}`} className="inline-flex min-h-11 items-center self-start rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover">
        {c.download}
      </a>

      <p className="rounded border border-border bg-surface px-4 py-3 text-sm text-foreground" role="status">
        <span className="font-medium">{c.waitingLead}</span> {waitingCount > 0 ? c.waiting(waitingCount) : c.allFiled}
      </p>

      {lessPreciseRows === null ? (
        <p className="rounded border border-border bg-surface px-4 py-3 text-sm text-foreground" role="status">
          {c.lessPreciseMissing}
        </p>
      ) : lessPreciseRows.some((r) => monthOnlyRows === null || r.date_precision !== "month") ? (
        <p className="rounded border border-border bg-surface px-4 py-3 text-sm text-foreground" role="status">
          <span className="font-medium">{c.lessPreciseLead}</span>{" "}
          {lessPreciseRows.filter((r) => monthOnlyRows === null || r.date_precision !== "month").map((r) => c.lessPrecise(Number(r.bills), formatBaht(Number(r.total), locale), howLabel[r.date_precision] ?? r.date_precision)).join(" ")}
        </p>
      ) : null}

      {failed ? (
        <p className="text-sm text-danger">
          {c.couldntLoad}: {failed.message}
        </p>
      ) : rows.length === 0 && monthOnlyBills === 0 ? (
        <p className="text-sm text-muted">{c.nothing}</p>
      ) : (
        <>
          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold text-foreground">
              {c.total}: {formatBaht(total, locale)}
            </h2>
            {monthOnlyBills > 0 && <p className="text-sm text-muted">{c.monthOnlyTotalNote(monthOnlyBills, formatBaht(monthOnlySum, locale))}</p>}
            <h3 className="text-sm font-medium text-foreground">{c.byType}</h3>
            <table className="w-full max-w-xl text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted">
                  <th className="py-1 pr-4 font-normal">{c.type}</th>
                  <th className="py-1 pr-4 font-normal" />
                  <th className="py-1 text-right font-normal">{c.amount}</th>
                </tr>
              </thead>
              <tbody>
                {typeRows.map(([label, v]) => (
                  <tr key={label} className="border-b border-border">
                    <td className="py-1 pr-4">{label}</td>
                    <td className="py-1 pr-4 text-muted">{c.bills(v.n)}</td>
                    <td className="py-1 text-right tabular-nums">{formatBaht(v.sum, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold text-foreground">{c.byMonth}</h2>
            {months.map((m) => {
              const list = byMonth.get(m) ?? [];
              const mo = (monthOnlyRows ?? []).filter((r) => r.key === m);
              const moSum = mo.reduce((n, r) => n + r.totalNum, 0);
              const moBills = mo.reduce((n, r) => n + Number(r.bills), 0);
              const monthTotal = list.reduce((sum, r) => sum + r.amountNum, 0) + moSum;
              return (
                <div key={m} className="flex flex-col gap-1 overflow-x-auto">
                  <h3 className="text-base font-medium text-foreground">
                    {formatMonth(`${m}-01`, locale, true)}: {formatBaht(monthTotal, locale)}
                    {moBills > 0 && <span aria-hidden="true"> *</span>}
                  </h3>
                  {moBills > 0 && <p className="text-sm text-muted">* {c.monthOnlyIncluded(moBills, formatBaht(moSum, locale))}</p>}
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-muted">
                        <th className="py-1 pr-3 font-normal">{c.date}</th>
                        <th className="py-1 pr-3 font-normal">{c.type}</th>
                        <th className="py-1 pr-3 font-normal">{c.source}</th>
                        <th className="py-1 pr-3 font-normal">{c.covers}</th>
                        <th className="py-1 pr-3 font-normal">{c.note}</th>
                        <th className="py-1 pr-3 text-right font-normal">{c.amount}</th>
                        <th className="py-1 font-normal">{c.receipt}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((r) => (
                        <tr key={`${r.source}-${r.row_id}`} className="border-b border-border align-top">
                          <td className="py-1 pr-3 whitespace-nowrap">{formatDate(r.bill_date, locale)}</td>
                          <td className="py-1 pr-3">{typeLabel(r)}</td>
                          <td className="py-1 pr-3">{c.sources[r.source] ?? r.source}</td>
                          <td className="py-1 pr-3 whitespace-nowrap">
                            {r.covers_month ? formatMonth(r.covers_month, locale, true) : ""}
                          </td>
                          <td className="py-1 pr-3">{r.note ?? ""}</td>
                          <td className="py-1 pr-3 text-right tabular-nums">{formatBaht(r.amountNum, locale)}</td>
                          <td className="py-1">{receiptCell(r)}</td>
                        </tr>
                      ))}
                      {mo.map((r) => (
                        <tr key={`mo-${r.bill_month}-${r.label}`} className="border-b border-border align-top italic">
                          <td className="py-1 pr-3 whitespace-nowrap text-muted">{c.monthOnlyMark}</td>
                          <td className="py-1 pr-3">{r.label}</td>
                          <td className="py-1 pr-3" />
                          <td className="py-1 pr-3" />
                          <td className="py-1 pr-3 text-muted">{c.bills(Number(r.bills))}</td>
                          <td className="py-1 pr-3 text-right tabular-nums">{formatBaht(r.totalNum, locale)}</td>
                          <td className="py-1" />
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </section>
        </>
      )}

      <p className="rounded border border-border bg-surface px-4 py-3 text-sm text-muted">
        <span className="font-medium text-foreground">{c.basisLead}</span> {c.basis}
      </p>
    </main>
  );
}
