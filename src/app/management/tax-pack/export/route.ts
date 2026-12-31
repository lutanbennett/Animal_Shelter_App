import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { billsCsv, csvResponse, type BillLine } from "@/lib/bills/export";
import { loadTaxPack, type TaxLine } from "@/lib/bills/tax-pack";
import { taxPeriod } from "@/lib/bills/tax-period";
import { toCsv } from "@/lib/csv";
import { driveImageUrl } from "@/lib/google/drive-client";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * GET: the tax pack's period as a spreadsheet. ?what=expenses (the default) is one row per bill line with every receipt
 * link; ?what=donations is the donation receipts issued. Asks reports.finance at read, as the page does.
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { t } = await getT();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response(t.management.expenses.signInDownload, { status: 401 });
  const perms = await loadPermissions();
  if (!can(perms, "reports.finance", "read")) return new Response("Not allowed.", { status: 403 });

  const url = new URL(request.url);
  const period = taxPeriod(url.searchParams.get("from"), url.searchParams.get("to"));
  const absolute = (path: string) => new URL(path, url.origin).toString();
  const name = `${period.fromMonth}-to-${period.toMonth}`;
  try {
    const pack = await loadTaxPack(supabase, period);
    if (url.searchParams.get("what") === "donations") {
      const csv = toCsv([
        ["Receipt number", "Issued on", "Donor", "Amount (THB)", "Voided", "Void reason", "Receipt link"],
        ...pack.receipts.map((r) => [
          r.number,
          r.issuedOn,
          r.donorName,
          r.total.toFixed(2),
          r.voided ? "yes" : "no",
          r.voidReason ?? "",
          absolute(`/management/donations/receipts/${r.id}/pdf`),
        ]),
      ]);
      return csvResponse(csv, `donation-receipts-${name}.csv`);
    }
    const links = (l: BillLine) => ((l as TaxLine).receiptFileIds ?? []).map((id) => absolute(driveImageUrl(id))).join(" ");
    return csvResponse(billsCsv(pack.lines, { withSupplier: true, withSlip: true, links, withInvoice: true }), `tax-pack-expenses-${name}.csv`);
  } catch (error) {
    return new Response(`${t.management.expenses.couldntLoad}: ${await dbErrorText("management.tax-pack.export", error)}`, { status: 500 });
  }
}
