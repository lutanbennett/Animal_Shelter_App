import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { billsCsv, csvResponse } from "@/lib/bills/export";
import { expenseBillLines } from "@/lib/bills/expense-lines";
import { expenseYear } from "@/lib/bills/expense-year";
import { labelPath } from "@/lib/bills/kind-tree";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * GET: the year on Management → Expenses as a spreadsheet, one row per bill line, with its supplier.
 * Payment slip says whether the bill has one filed (the file itself is opened on the bill). The Bills column is 1 on a bill's first line and 0 on the rest, so summing it still counts bills. Asks reports.expenses at read, as
 * the page does, and the three report functions check it again in the database.
 *
 * Bills dated only to a month come from expense_month_only, line by line. Those dated only to a year or not at all
 * come from expense_less_precise, which returns totals (the bill tables are unreadable to this card).
 */
export const dynamic = "force-dynamic";


export async function GET(request: Request) {
  const c = (await getDictionary("en")).management.expenses;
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
    const lines = await expenseBillLines(supabase, { from: `${year}-01-01`, to: `${year}-12-31`, yearLabel: String(year) });
    return csvResponse(billsCsv(lines, { withSupplier: true, withSlip: true, withInvoice: true }), `expenses-${year}.csv`);
  } catch (error) {
    return new Response(`${t.management.expenses.couldntLoad}: ${await dbErrorText("management.expenses.export", error)}`, { status: 500 });
  }
}
