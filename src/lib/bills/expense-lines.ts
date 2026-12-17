import type { SupabaseClient } from "@supabase/supabase-js";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { allRows, type BillLine } from "@/lib/bills/export";
import { labelPath } from "@/lib/bills/kind-tree";

/**
 * The expense lines of a period, one per bill line, for the Expenses download and the tax pack. The bill tables are
 * unreadable to these cards, so everything comes from the three expense functions, which each ask reports.expenses.
 */
const c = getDictionary("en").management.expenses;

export type ExpenseBillLine = BillLine & {
  /** The bill the line is on, for its attached receipts. Absent on a totals row. */
  billId?: string;
  /** The receipt the report function itself names: covers a receipt filed on the vet visit. */
  receiptFileId?: string | null;
};

type Row = {
  receipt_file_id: string | null;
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

/**
 * `from` and `to` are days. `lessFrom` reaches back to the start of the year, so a bill dated only to a year is still mentioned
 * when the period starts after January. Throws on a failed read: a short file would look complete.
 */
export async function expenseBillLines(
  supabase: SupabaseClient,
  { from: start, to: end, lessFrom = start, yearLabel }: { from: string; to: string; lessFrom?: string; yearLabel: string },
): Promise<ExpenseBillLine[]> {
  const [rows, monthOnly, less, tree] = await Promise.all([
    allRows<Row>((from, to) => supabase.rpc("expense_report", { p_from: start, p_to: end }).range(from, to)),
    allRows<MonthRow>((from, to) =>
      supabase.rpc("expense_month_only", { p_from: start, p_to: end }).range(from, to),
    ),
    allRows<{ date_precision: string; bills: number; total: number | string }>((from, to) => supabase.rpc("expense_less_precise", { p_from: lessFrom, p_to: end }).range(from, to)),
    allRows<{ id: string; label: string; parent_id: string | null }>((from, to) => supabase.rpc("expense_kinds").range(from, to)),
  ]);
  const kinds = tree.map((k) => ({ id: k.id, label: k.label, parentId: k.parent_id }));
  // Every group above the type, top first.
  const groupOf = (id: string) => labelPath(kinds, id).slice(0, -1).join(" › ");
  const counted = new Set<string>();
  const firstOfBill = (id: string) => (counted.has(id) ? 0 : (counted.add(id), 1));
  const lines: ExpenseBillLine[] = [
    ...rows.map((r): ExpenseBillLine => ({
      billId: r.bill_id,
      receiptFileId: r.receipt_file_id,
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
    ...monthOnly.map((r): ExpenseBillLine => ({
      billId: r.bill_id,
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
      .map((r): ExpenseBillLine => ({
        date: r.date_precision === "year" ? yearLabel : "",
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
  return lines;
}
