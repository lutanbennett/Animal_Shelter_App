import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import type { InvoiceOutcome } from "./actions";

/**
 * Files the invoice photos picked on the receiving form onto the bill or the waiting card the save made, and says what
 * became of the invoice. Empty when there is nothing to say.
 */
export async function fileInvoicePhotos(
  t: Dictionary,
  invoice: InvoiceOutcome | undefined,
  uploads: { queued: unknown[]; upload: (url: string) => Promise<{ failed: number | boolean }> },
): Promise<string> {
  const o = t.deliveries.invoice;
  const said = invoice && invoice.state !== "none" ? o[invoice.state] : "";
  if (uploads.queued.length === 0) return said;
  const url = invoice?.billId ? `/api/bills/bill/${invoice.billId}` : invoice?.cardId ? `/api/bills/bill_inbox/${invoice.cardId}` : null;
  if (!url) return [said, o.photoNotAdded].filter(Boolean).join(" ");
  const filed = await uploads.upload(url);
  return [said, filed.failed ? t.bills.photo.failed : ""].filter(Boolean).join(" ");
}
