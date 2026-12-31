import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { csvResponse } from "@/lib/bills/export";
import { toCsv } from "@/lib/csv";
import { todayIso } from "@/lib/format";
import { loadVetCosts, vetRange } from "@/lib/bills/vet-costs";
import { dbErrorText } from "@/lib/db-error-text";

/** GET: the vet-care report as a spreadsheet, one row per bill line. Asks bills.all, as the page does. */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { t, locale } = await getT();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response(t.management.expenses.signInDownload, { status: 401 });
  if (!can(await loadPermissions(), "bills.all")) return new Response("Not allowed.", { status: 403 });
  const q = new URL(request.url).searchParams;
  const { from, to } = vetRange(q.get("from") ?? undefined, q.get("to") ?? undefined, todayIso());
  try {
    const r = await loadVetCosts(supabase, locale, from, to);
    const rows = [["Animal", "Bill date", "Visit date", "Clinic", "Veterinary care billed (baht)"], ...r.lines.map((l) => [l.animal, l.date, l.visitDate, l.clinic, l.amount.toFixed(2)])];
    return csvResponse(toCsv(rows), `vet-care-${from}-to-${to}.csv`);
  } catch (error) {
    return new Response(await dbErrorText("bills.vet-costs.export", error), { status: 500 });
  }
}
