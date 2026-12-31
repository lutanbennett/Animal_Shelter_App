import Link from "@/components/Link";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { formatBaht, formatDate, formatMonth, formatYear, todayIso } from "@/lib/format";
import { driveImageUrl } from "@/lib/google/drive-client";
import { requirePermission } from "@/lib/permissions/require";
import { expenseYear } from "@/lib/bills/expense-year";
import { groupExpenses, typeTotals, type ExpenseGroup, type ExpenseLine } from "@/lib/bills/expense-groups";
import { showCoversColumn } from "@/lib/bills/covers-column";
import { allRowsResult } from "@/lib/bills/export";
import { labelPath } from "@/lib/bills/kind-tree";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { ChevronDown } from "lucide-react";
import { dbErrorText } from "@/lib/db-error-text";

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
  payment_slip_count: number;
  bill_id: string;
  supplier_id: string | null;
  supplier_name: string | null;
};

type DayRow = ExpenseRow & { amountNum: number };
type MonthOnlyRow = {
  bill_month: string;
  kind_id: string;
  kind_label: string | null;
  parent_label: string | null;
  total: number | string;
  row_id: string;
  bill_id: string;
  supplier_id: string | null;
  supplier_name: string | null;
  note: string | null;
};
type Line = ExpenseLine<DayRow | MonthOnlyRow>;

/** One level of the accordion: a native <details>, closed on every visit, with its own total on the closed line. */
function Fold({ label, total, marked, children, open }: { label: string; total: string; marked: boolean; children: React.ReactNode; open?: boolean }) {
  return (
    <details className="border-b border-border" open={open}>
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 py-2 text-sm font-medium text-foreground hover:bg-surface-hover [&::-webkit-details-marker]:hidden">
        <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-muted transition-transform [details[open]>summary>&]:rotate-180" />
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{label}</span>
        <span className="shrink-0 tabular-nums">
          {total}
          {marked && <span aria-hidden="true"> *</span>}
        </span>
      </summary>
      <div className="flex flex-col pb-2 pl-4 sm:pl-6">{children}</div>
    </details>
  );
}

/**
 * Management → Expenses: what the shelter has spent, by type and by month, each line linking to its receipt. For an outside
 * accountant (docs/decisions/2026-11-05-accountant-card-expenses.md). It READS ONLY: there is no control on this page that
 * changes anything, so there is nothing to gate beyond the page itself. The figures come from expense_report() (0317), which asks
 * reports.expenses at read in the database, because the bill tables are readable only to the activities that write them.
 * Grouped on the date printed on the bill; fixed outgoings (a forecast) and money received are not read.
 */
export default async function ExpensesPage(props: PageProps<"/management/expenses">) {
  await requirePermission("reports.expenses", "read");
  const { t, locale, region } = await getT();
  const c = t.management.expenses;
  const searchParams = await props.searchParams;

  const thisYear = Number(todayIso().slice(0, 4));
  const year = expenseYear(searchParams.year);
  const view = searchParams.by === "type" ? "type" : searchParams.by === "supplier" ? "supplier" : "month";
  const href = (y: number, by: "month" | "type" | "supplier") => `/management/expenses?year=${y}${by === "month" ? "" : `&by=${by}`}`;
  // The lines of one top group are drawn at a time (the whole year is over 1.5 MB of page); every total below is still over the whole year.
  const openKey = typeof searchParams.open === "string" ? searchParams.open : null;

  const supabase = await createClient();
  const [report, waiting, lessPrecise, monthOnly, kindTree] = await Promise.all([
    allRowsResult<never>((from, to) => supabase.rpc("expense_report", { p_from: `${year}-01-01`, p_to: `${year}-12-31` }).range(from, to)),
    supabase.rpc("expense_waiting_count"),
    // Bills whose date is only a month, only a year or unreadable (0511) are not in expense_report, which filters on a day. This
    // asks for them so they are shown as undated rather than absent. The function is proposed in
    // docs/decisions/2026-12-10-bill-date-precision-app.md and may not exist yet: that is reported, never hidden.
    allRowsResult<never>((from, to) => supabase.rpc("expense_less_precise", { p_from: `${year}-01-01`, p_to: `${year}-12-31` }).range(from, to)),
    // Bills dated only to a month (0515) ARE counted, in their month, and marked so the page never implies a day it does not know.
    allRowsResult<never>((from, to) => supabase.rpc("expense_month_only", { p_from: `${year}-01-01`, p_to: `${year}-12-31` }).range(from, to)),
    // The groups each bill type sits in (0536). If it fails the report says so: parent labels alone would subtotal wrongly.
    supabase.rpc("expense_kinds"),
  ]);
  const failed = report.error ?? waiting.error ?? kindTree.error;
  const kinds = ((kindTree.data ?? []) as { id: string; label: string; parent_id: string | null; labels: Labels }[]).map((k) => ({ id: k.id, label: labelOr(k.labels, "label", locale, k.label), parentId: k.parent_id }));
  const rows = ((report.data ?? []) as ExpenseRow[]).map((r) => ({ ...r, amountNum: Number(r.amount) }));
  const waitingCount = typeof waiting.data === "number" ? waiting.data : 0;
  const lessPreciseRows = lessPrecise.error ? null : ((lessPrecise.data ?? []) as { date_precision: string; bills: number; total: number | string }[]);
  // If 0515 is not applied the month-only bills are not counted, so the notice below keeps listing them as left out.
  const monthOnlyRows = monthOnly.error
    ? null
    : ((monthOnly.data ?? []) as MonthOnlyRow[]).map((r) => ({
        ...r,
        key: r.bill_month.slice(0, 7),
        totalNum: Number(r.total),
      }));
  const howLabel: Record<string, string> = { month: c.howMonth, year: c.howYear, none: c.howNone };

  const monthOnlyBills = new Set((monthOnlyRows ?? []).map((r) => r.bill_id)).size;
  const monthOnlySum = (monthOnlyRows ?? []).reduce((n, r) => n + r.totalNum, 0);
  const total = rows.reduce((sum, r) => sum + r.amountNum, 0) + monthOnlySum;
  // The top group holds everything under it, level by level, so Fuel is never money beside Vehicle costs.
  const typeParts = (r: { kind_id: string; kind_label: string | null }) => {
    const [type = r.kind_label ?? "", ...sub] = labelPath(kinds, r.kind_id);
    return { type, sub };
  };
  const supplierOf = (r: { supplier_id: string | null; supplier_name: string | null; bill_id: string }) => ({
    supplierId: r.supplier_id,
    supplier: r.supplier_name ?? c.noSupplier,
    billId: r.bill_id,
  });
  const lines: Line[] = [
    ...rows.map((r) => ({
      month: r.bill_date.slice(0, 7),
      ...typeParts(r),
      ...supplierOf(r),
      amount: r.amountNum,
      monthOnly: false,
      value: r,
    })),
    ...(monthOnlyRows ?? []).map((r) => ({
      month: r.key,
      ...typeParts(r),
      ...supplierOf(r),
      amount: r.totalNum,
      monthOnly: true,
      value: r,
    })),
  ];
  // Counted by bill, not by line: a bill with two lines of one type is one bill.
  const typeRows = typeTotals(lines);
  const groups = groupExpenses(lines, view === "supplier" ? ["type", "supplier", "month"] : view === "type" ? ["type", "month"] : ["month", "type"]);
  const monthLabel = (m: string) => formatMonth(`${m}-01`, locale, true);

  // A closing entry (0554) has no receipt on purpose, so it says what it is instead of "no receipt".
  const closing = new Set(((await supabase.rpc("closing_entry_ids")).data ?? []) as string[]);
  const receiptCell = (r: ExpenseRow) =>
    closing.has(r.bill_id) ? (
      <span className="text-muted">{c.closingEntry}</span>
    ) : r.receipt_file_id ? (
      <span className="flex items-center gap-2">
        <a href={driveImageUrl(r.receipt_file_id)} target="_blank" rel="noreferrer" className="text-primary underline">
          {c.receipt}
        </a>
        {r.receipt_count > 1 && <span className="text-xs text-muted">{c.moreReceipts(r.receipt_count - 1)}</span>}
      </span>
    ) : (
      <span className="flex flex-col">
        <span className="text-muted">{c.noReceipt}</span>
        {r.payment_slip_count > 0 && <span className="text-xs text-muted">{c.paymentSlip}</span>}
      </span>
    );

  // Newest day first; bills dated only to the month have no day and sit under them in italics.
  const dayTable = (list: Line[]) => {
    const covers = showCoversColumn(list.filter((l) => !l.monthOnly).map((l) => l.value as DayRow));
    return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-muted">
            <th className="py-1 pr-3 font-normal">{c.date}</th>
            <th className="py-1 pr-3 text-right font-normal">{c.amount}</th>
            <th className="py-1 pr-3 font-normal">{c.note}</th>
            <th className="py-1 pr-3 font-normal">{c.source}</th>
            {covers && <th className="py-1 pr-3 font-normal">{c.covers}</th>}
            <th className="py-1 font-normal">{c.receipt}</th>
          </tr>
        </thead>
        <tbody>
          {list
            .filter((l) => !l.monthOnly)
            .map((l) => l.value as DayRow)
            .sort((a, b) => b.bill_date.localeCompare(a.bill_date))
            .map((r) => (
              <tr key={`${r.source}-${r.row_id}`} className="border-b border-border align-top">
                <td className="py-1 pr-3 whitespace-nowrap">{formatDate(r.bill_date, locale)}</td>
                <td className="py-1 pr-3 text-right whitespace-nowrap tabular-nums">{formatBaht(r.amountNum, locale, region.currencyCode)}</td>
                <td className="py-1 pr-3">{r.note ?? ""}</td>
                <td className="py-1 pr-3">{c.sources[r.source] ?? r.source}</td>
                {covers && <td className="py-1 pr-3 whitespace-nowrap">{r.covers_month ? formatMonth(r.covers_month, locale, true) : ""}</td>}
                <td className="py-1">{receiptCell(r)}</td>
              </tr>
            ))}
          {list
            .filter((l) => l.monthOnly)
            .map((l) => {
              const r = l.value as MonthOnlyRow;
              return (
                <tr key={`mo-${r.row_id}`} className="border-b border-border align-top italic">
                  <td className="py-1 pr-3 whitespace-nowrap text-muted">{c.monthOnlyMark}</td>
                  <td className="py-1 pr-3 text-right whitespace-nowrap tabular-nums">{formatBaht(l.amount, locale, region.currencyCode)}</td>
                  <td className="py-1 pr-3">{r.note ?? ""}</td>
                  <td className="py-1 pr-3" />
                  {covers && <td className="py-1 pr-3" />}
                  <td className="py-1" />
                </tr>
              );
            })}
        </tbody>
      </table>
    </div>
    );
  };

  // The last level of every order: the lines on the type itself, then one fold per child type.
  const days = (g: ExpenseGroup<DayRow | MonthOnlyRow>): React.ReactNode => (
    <>
      {g.lines.length > 0 && dayTable(g.lines)}
      {g.subs.map(subFold)}
    </>
  );
  const subFold = (sub: ExpenseGroup<DayRow | MonthOnlyRow>): React.ReactNode => (
    <Fold key={sub.key} label={sub.key} total={formatBaht(sub.total, locale, region.currencyCode)} marked={sub.monthOnlyBills > 0}>
      {days(sub)}
    </Fold>
  );

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-foreground">{c.title}</h1>
        <p className="text-sm text-muted">{c.subtitle}</p>
      </div>

      <nav className="flex items-center gap-3 text-sm" aria-label={c.year}>
        <Link href={href(year - 1, view)} className="text-primary underline">
          {c.previousYear}
        </Link>
        <span className="font-medium text-foreground">
          {c.year} {formatYear(year, locale)}
        </span>
        {year < thisYear && (
          <Link href={href(year + 1, view)} className="text-primary underline">
            {c.nextYear}
          </Link>
        )}
      </nav>

      <Link href="/management/expenses/deposits" className="inline-flex min-h-11 items-center self-start text-sm text-primary underline">
        {c.openDeposits}
      </Link>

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
          {lessPreciseRows.filter((r) => monthOnlyRows === null || r.date_precision !== "month").map((r) => c.lessPrecise(Number(r.bills), formatBaht(Number(r.total), locale, region.currencyCode), howLabel[r.date_precision] ?? r.date_precision)).join(" ")}
        </p>
      ) : null}

      {failed ? (
        <p className="text-sm text-danger">
          {c.couldntLoad}: {await dbErrorText("management.expenses", failed)}
        </p>
      ) : rows.length === 0 && monthOnlyBills === 0 ? (
        <p className="text-sm text-muted">{c.nothing}</p>
      ) : (
        <>
          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold text-foreground">
              {c.total}: {formatBaht(total, locale, region.currencyCode)}
            </h2>
            {monthOnlyBills > 0 && <p className="text-sm text-muted">{c.monthOnlyTotalNote(monthOnlyBills, formatBaht(monthOnlySum, locale, region.currencyCode))}</p>}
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
                {typeRows.map((r) => (
                  <tr key={JSON.stringify(r.path)} className={`border-b border-border ${r.path.length === 1 ? "font-medium" : ""}`}>
                    <td className="py-1 pr-4" style={{ paddingLeft: `${r.path.length - 1}rem` }}>{r.path[r.path.length - 1]}</td>
                    <td className="py-1 pr-4 text-muted">{c.bills(r.bills)}</td>
                    <td className="py-1 text-right tabular-nums">{formatBaht(r.total, locale, region.currencyCode)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold text-foreground">{c.everyBill}</h2>
            <nav className="flex flex-wrap gap-2 text-sm" aria-label={c.groupBy}>
              {(["month", "type", "supplier"] as const).map((by) => (
                <Link
                  key={by}
                  href={href(year, by)}
                  scroll={false}
                  aria-current={by === view ? "true" : undefined}
                  className={`inline-flex min-h-11 items-center rounded border px-4 ${by === view ? "border-primary font-medium text-primary" : "border-border text-foreground hover:bg-surface-hover"}`}
                >
                  {by === "month" ? c.monthFirst : by === "type" ? c.typeFirst : c.supplierFirst}
                </Link>
              ))}
            </nav>
            {/* Keyed, so a change of year or order starts closed rather than keeping what was open. */}
            <div key={`${year}-${view}`} className="flex flex-col border-t border-border">
              {groups.map((outer) => outer.key !== openKey ? (
                <Link key={outer.key} href={`${href(year, view)}&open=${encodeURIComponent(outer.key)}`} scroll={false} className="flex min-h-11 items-center gap-2 border-b border-border py-2 text-sm font-medium text-foreground hover:bg-surface-hover">
                  <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 -rotate-90 text-muted" />
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{view === "month" ? monthLabel(outer.key) : outer.key}</span>
                  <span className="shrink-0 tabular-nums">
                    {formatBaht(outer.total, locale, region.currencyCode)}
                    {outer.monthOnlyBills > 0 && <span aria-hidden="true"> *</span>}
                  </span>
                </Link>
              ) : (
                <Fold key={outer.key} open label={view === "month" ? monthLabel(outer.key) : outer.key} total={formatBaht(outer.total, locale, region.currencyCode)} marked={outer.monthOnlyBills > 0}>
                  {outer.monthOnlyBills > 0 && <p className="py-1 text-sm text-muted">* {c.monthOnlyIncluded(outer.monthOnlyBills, formatBaht(outer.monthOnlySum, locale, region.currencyCode))}</p>}
                  {outer.children.map((inner) => (
                    <Fold key={inner.key} label={view === "type" ? monthLabel(inner.key) : inner.label} total={formatBaht(inner.total, locale, region.currencyCode)} marked={inner.monthOnlyBills > 0}>
                      {view === "supplier"
                        ? inner.children.map((month) => (
                            <Fold key={month.key} label={monthLabel(month.key)} total={formatBaht(month.total, locale, region.currencyCode)} marked={month.monthOnlyBills > 0}>
                              {days(month)}
                            </Fold>
                          ))
                        : days(inner)}
                    </Fold>
                  ))}
                </Fold>
              ))}
            </div>
          </section>
        </>
      )}

      <p className="rounded border border-border bg-surface px-4 py-3 text-sm text-muted">
        <span className="font-medium text-foreground">{c.basisLead}</span> {c.basis}
      </p>
    </main>
  );
}
