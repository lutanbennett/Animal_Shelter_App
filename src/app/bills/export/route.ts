import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { todayIso } from "@/lib/format";
import { allRows, billsCsv, csvResponse, type BillLine } from "@/lib/bills/export";

/**
 * GET ?list=general|utilities[&queue=1]: the filed bills on that screen as a spreadsheet, one line per bill, in the
 * same shape as the Expenses file. Each list asks its own screen's activity; the table's policy asks it again.
 * Voided bills are left out: they are in no total, and a pivot would add them back.
 */
export const dynamic = "force-dynamic";

const sources = getDictionary("en").management.expenses.sources;

const LISTS = {
  general: { table: "general_bills", activity: "bills.general", source: "general_bill", columns: "" },
  utilities: { table: "utility_bills", activity: "bills.utilities", source: "utility_bill", columns: ", covers_month" },
} as const;

type Row = {
  id: string;
  kind_id: string;
  bill_date: string | null;
  bill_period: string | null;
  date_precision: string;
  covers_month?: string | null;
  amount: number | string;
  note: string | null;
};

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response((await getT()).t.management.expenses.signInDownload, { status: 401 });

  const params = new URL(request.url).searchParams;
  const asked = params.get("list");
  if (asked !== "general" && asked !== "utilities") return new Response("Unknown list.", { status: 400 });
  const list = LISTS[asked];
  if (!can(await loadPermissions(), list.activity)) return new Response("Not allowed.", { status: 403 });

  // The General bills screen's "no supplier yet" filter (same test as the page).
  const queue = asked === "general" && params.get("queue") === "1";
  try {
    const [bills, kinds] = await Promise.all([
      allRows<Row>((from, to) => {
        let q = supabase
          .from(list.table)
          .select(`id, kind_id, bill_date, bill_period, date_precision, amount, note${list.columns}`)
          .is("voided_at", null);
        if (queue) q = q.is("account_id", null).eq("no_name_on_receipt", false);
        return q.order("bill_date", { ascending: false, nullsFirst: false }).order("id").range(from, to);
      }),
      allRows<{ id: string; label: string; parent_id: string | null }>((from, to) =>
        supabase.from("bill_kinds").select("id, label, parent_id").order("id").range(from, to),
      ),
    ]);
    const kind = new Map(kinds.map((k) => [k.id, k]));
    const lines = bills.map((b): BillLine => {
      const k = kind.get(b.kind_id);
      const precision = b.bill_date ? "day" : b.date_precision === "month" || b.date_precision === "year" ? b.date_precision : "unreadable";
      return {
        date: b.bill_date ?? (precision === "month" ? (b.bill_period?.slice(0, 7) ?? "") : precision === "year" ? (b.bill_period?.slice(0, 4) ?? "") : ""),
        datePrecision: precision,
        parentType: (k?.parent_id && kind.get(k.parent_id)?.label) || "",
        type: k?.label ?? "",
        source: sources[list.source],
        coversMonth: b.covers_month?.slice(0, 7) ?? "",
        bills: 1,
        amount: Number(b.amount),
        notInTotal: null,
        note: b.note ?? "",
      };
    });
    return csvResponse(billsCsv(lines), `${asked}-bills${queue ? "-no-supplier" : ""}-${todayIso()}.csv`);
  } catch (error) {
    return new Response(`Could not build the file: ${(error as Error).message}`, { status: 500 });
  }
}
