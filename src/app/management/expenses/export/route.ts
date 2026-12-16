import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { allRows, billsCsv, csvResponse, type BillLine } from "@/lib/bills/export";
import { expenseYear } from "@/lib/bills/expense-year";
import { labelPath } from "@/lib/bills/kind-tree";

/**
 * GET: the year on Management → Expenses as a spreadsheet, one row per bill line, with its supplier.
 * Payment slip says whether the bill has one filed (the file itself is opened on the bill). The Bills column is 1 on a bill's first line and 0 on the rest, so summing it still counts bills. Asks reports.expenses at read, as
 * the page does, and the three report functions check it again in the database.
 *
 * Bills dated only to a month come from expense_month_only, line by line. Those dated only to a year or not at all
 * come from expense_less_precise, which returns totals (the bill tables are unreadable to this card).
 */
export const dynamic = "force-dynamic";

const c = getDictionary("en").management.expenses;

type Row = {
  source: string;
  bill_date: string;
  kind_id: string;
  kind_label: string | null;
  parent_label: string | null;
  amount: number | string;
  covers_month: string | null;
  note: string | null;
  bill_id: string;
  supplier_name: string | null;
  vat_amount: number | string | null;
  payment_slip_count: number;
};

type MonthRow = Pick<Row, "kind_id" | "kind_label" | "parent_label" | "note" | "bill_id" | "supplier_name" | "vat_amount" | "payment_slip_count"> & { bill_month: string; total: number | string };

const vatOf = (v: number | string | null) => (v === null ? null : Number(v));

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
    const [rows, monthOnly, less, tree] = await Promise.all([
      allRows<Row>((from, to) => supabase.rpc("expense_report", { p_from: yearStart, p_to: yearEnd }).range(from, to)),
      allRows<MonthRow>((from, to) =>
        supabase.rpc("expense_month_only", { p_from: yearStart, p_to: yearEnd }).range(from, to),
      ),
      allRows<{ date_precision: string; bills: number; total: number | string }>((from, to) => supabase.rpc("expense_less_precise", { p_from: yearStart, p_to: yearEnd }).range(from, to)),
      allRows<{ id: string; label: string; parent_id: string | null }>((from, to) => supabase.rpc("expense_kinds").range(from, to)),
    ]);
    const kinds = tree.map((k) => ({ id: k.id, label: k.label, parentId: k.parent_id }));
    // Every group above the type, top first.
    const groupOf = (id: string) => labelPath(kinds, id).slice(0, -1).join(" › ");
    const counted = new Set<string>();
    const firstOfBill = (id: string) => (counted.has(id) ? 0 : (counted.add(id), 1));
    const lines: BillLine[] = [
      ...rows.map((r): BillLine => ({
        date: r.bill_date,
        datePrecision: "day",
        parentType: groupOf(r.kind_id),
        type: r.source === "clinic_visit" ? c.veterinary : (r.kind_label ?? ""),
        source: c.sources[r.source] ?? r.source,
        coversMonth: r.covers_month?.slice(0, 7) ?? "",
        bills: firstOfBill(r.bill_id),
        amount: Number(r.amount),
        notInTotal: null,
        note: r.note ?? "",
        supplier: r.supplier_name ?? "",
        vat: vatOf(r.vat_amount),
        // A vet visit's typed cost is not a bill, so it can hold no slip: blank, not "no".
        paymentSlip: r.source === "clinic_visit" ? null : r.payment_slip_count > 0,
      })),
      ...monthOnly.map((r): BillLine => ({
        date: r.bill_month.slice(0, 7),
        datePrecision: "month",
        parentType: groupOf(r.kind_id),
        type: r.kind_label ?? "",
        source: "",
        coversMonth: "",
        bills: firstOfBill(r.bill_id),
        amount: Number(r.total),
        notInTotal: null,
        note: r.note ?? "",
        supplier: r.supplier_name ?? "",
        vat: vatOf(r.vat_amount),
        paymentSlip: r.payment_slip_count > 0,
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
    return csvResponse(billsCsv(lines, { withSupplier: true, withSlip: true }), `expenses-${year}.csv`);
  } catch (error) {
    return new Response(`${t.management.expenses.couldntLoad}: ${(error as Error).message}`, { status: 500 });
  }
}
