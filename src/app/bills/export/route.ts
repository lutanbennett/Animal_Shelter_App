import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { todayIso } from "@/lib/format";
import { allRows, billsCsv, csvResponse, type BillLine } from "@/lib/bills/export";
import { labelPath } from "@/lib/bills/kind-tree";
import { applyBillFilters, billLineEmbeds, parseBillFilters } from "@/lib/bills/list-filters";
import type { SearchKind } from "@/lib/bills/list-search";
import { searchHits } from "../list/rows";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * GET ?list=bills|utilities: the bills as a spreadsheet, one row per bill LINE, in the same shape as the Expenses file.
 * Both ask bills.all, the activity the tables' policies ask. Voided bills are left out: they are in no total.
 * ?list=bills also takes All bills' own filters and search (#onebx t12), so the file holds the bills being shown.
 */
export const dynamic = "force-dynamic";


type Row = {
  id: string;
  kind_id: string;
  description: string | null;
  amount: number | string | null;
  covers_month: string | null;
  position: number;
  bill_id: string;
  bills: { invoice_number: string | null; bill_date: string | null; bill_period: string | null; date_precision: string; note: string | null };
};

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response((await getT()).t.management.expenses.signInDownload, { status: 401 });

  const params = new URL(request.url).searchParams;
  const asked = params.get("list");
  if (asked !== "bills" && asked !== "utilities") return new Response("Unknown list.", { status: 400 });
  if (!can(await loadPermissions(), "bills.all")) return new Response("Not allowed.", { status: 403 });

  try {
    // The bills the list is showing, or null when nothing narrows it. The utilities list takes no filters.
    let shown: Set<string> | null = null;
    const filters = parseBillFilters(Object.fromEntries(params));
    const search = (params.get("q") ?? "").trim().slice(0, 60);
    if (asked === "bills" && (search || Object.values(filters).some(Boolean))) {
      const listKinds = await allRows<SearchKind>((from, to) => supabase.from("bill_kinds").select("id, parent_id, label, labels").order("id").range(from, to));
      const matches = search || filters.words ? await searchHits(supabase, listKinds, search, filters.words) : null;
      const bills = await allRows<{ id: string; invoice_number: string | null; supplier_id: string | null }>((from, to) =>
        applyBillFilters(supabase.from("bills").select("id, invoice_number, supplier_id" + billLineEmbeds(filters)).order("id"), filters, listKinds)
          .range(from, to)
          .returns<{ id: string; invoice_number: string | null; supplier_id: string | null }[]>(),
      );
      shown = new Set((matches ? bills.filter(matches) : bills).map((x) => x.id));
    }

    const [rows, kinds] = await Promise.all([
      allRows<Row>((from, to) => {
        let q = supabase
          .from("bill_lines")
          .select("id, bill_id, kind_id, description, amount, covers_month, position, bills!bill_lines_bill_fkey!inner(invoice_number, bill_date, bill_period, date_precision, note)")
          .is("bills.voided_at", null);
        if (asked === "utilities") q = q.not("covers_month", "is", null);
        return q.order("bill_id").order("position").order("id").range(from, to);
      }),
      allRows<{ id: string; label: string; parent_id: string | null }>((from, to) =>
        supabase.from("bill_kinds").select("id, label, parent_id").order("id").range(from, to),
      ),
    ]);
    const kind = new Map(kinds.map((k) => [k.id, k]));
    const tree = kinds.map((k) => ({ id: k.id, label: k.label, parentId: k.parent_id }));
    const sources = (await getDictionary("en")).management.expenses.sources;
  const lines = rows.filter((r) => !shown || shown.has(r.bill_id)).map((r): BillLine => {
      const k = kind.get(r.kind_id);
      const b = r.bills;
      const precision = b.bill_date ? "day" : b.date_precision === "month" || b.date_precision === "year" ? b.date_precision : "unreadable";
      return {
        date: b.bill_date ?? (precision === "month" ? (b.bill_period?.slice(0, 7) ?? "") : precision === "year" ? (b.bill_period?.slice(0, 4) ?? "") : ""),
        datePrecision: precision,
        parentType: labelPath(tree, r.kind_id).slice(0, -1).join(" › "),
        type: k?.label ?? "",
        source: sources.bill,
        coversMonth: r.covers_month?.slice(0, 7) ?? "",
        // One per bill, so a pivot's sum of this column counts bills, not lines.
        bills: r.position === 1 ? 1 : 0,
        amount: r.amount == null ? null : Number(r.amount),
        notInTotal: null,
        note: r.description ?? b.note ?? "",
        invoiceNumber: b.invoice_number,
      };
    });
    return csvResponse(billsCsv(lines, { withInvoice: true }), `${asked}-${todayIso()}.csv`);
  } catch (error) {
    return new Response(`Could not build the file: ${await dbErrorText("bills.export", error)}`, { status: 500 });
  }
}
