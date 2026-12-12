import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { allRows, billsCsv, csvResponse, type BillLine } from "@/lib/bills/export";
import { expenseYear } from "@/lib/bills/expense-year";

/**
 * GET: the year on Management → Expenses as a spreadsheet, one line per bill. Asks reports.expenses at read, as
 * the page does, and the three report functions check it again in the database.
 *
 * Bills dated only to a month, a year or not at all come from expense_month_only and expense_less_precise, which
 * return totals, not bills (the bill tables are unreadable to this card): each is one line with a bill count.
 */
export const dynamic = "force-dynamic";

const c = getDictionary("en").management.expenses;

type Row = {
  source: string;
  bill_date: string;
  kind_label: string | null;
  parent_label: string | null;
  amount: number | string;
  covers_month: string | null;
  note: string | null;
};

export async function GET(request: Request) {
  const { t } = await getT();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response(t.management.expenses.signInDownload, { status: 401 });
  if (!can(await loadPermissions(), "reports.expenses", "read")) return new Response("Not allowed.", { status: 403 });

  const year = expenseYear(new URL(request.url).searchParams.get("year"));
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  try {
    const [rows, monthOnly, less] = await Promise.all([
      allRows<Row>((from, to) => supabase.rpc("expense_report", { p_from: yearStart, p_to: yearEnd }).range(from, to)),
      allRows<{ bill_month: string; kind_label: string | null; parent_label: string | null; bills: number; total: number | string }>((from, to) =>
        supabase.rpc("expense_month_only", { p_from: yearStart, p_to: yearEnd }).range(from, to),
      ),
      allRows<{ date_precision: string; bills: number; total: number | string }>((from, to) => supabase.rpc("expense_less_precise", { p_from: yearStart, p_to: yearEnd }).range(from, to)),
    ]);
    const lines: BillLine[] = [
      ...rows.map((r): BillLine => ({
        date: r.bill_date,
        datePrecision: "day",
        parentType: r.parent_label ?? "",
        type: r.source === "clinic_visit" ? c.veterinary : (r.kind_label ?? ""),
        source: c.sources[r.source] ?? r.source,
        coversMonth: r.covers_month?.slice(0, 7) ?? "",
        bills: 1,
        amount: Number(r.amount),
        notInTotal: null,
        note: r.note ?? "",
      })),
      ...monthOnly.map((r): BillLine => ({
        date: r.bill_month.slice(0, 7),
        datePrecision: "month",
        parentType: r.parent_label ?? "",
        type: r.kind_label ?? "",
        source: "",
        coversMonth: "",
        bills: Number(r.bills),
        amount: Number(r.total),
        notInTotal: null,
        note: "",
      })),
      // "month" rows are the ones listed just above, so only year-only and unreadable remain.
      ...less
        .filter((r) => r.date_precision !== "month")
        .map((r): BillLine => ({
          date: r.date_precision === "year" ? String(year) : "",
          datePrecision: r.date_precision === "year" ? "year" : "unreadable",
          parentType: "",
          type: "",
          source: "",
          coversMonth: "",
          bills: Number(r.bills),
          amount: null,
          notInTotal: Number(r.total),
          note: r.date_precision === "year" ? "" : "Date cannot be read, so these belong to no year and appear in every year's file.",
        })),
    ];
    return csvResponse(billsCsv(lines), `expenses-${year}.csv`);
  } catch (error) {
    return new Response(`${t.management.expenses.couldntLoad}: ${(error as Error).message}`, { status: 500 });
  }
}
