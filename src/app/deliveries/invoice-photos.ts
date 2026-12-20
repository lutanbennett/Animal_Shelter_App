import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import type { InvoiceOutcome } from "./actions";

/**
 * Files the invoice photos picked on the receiving form onto the bill or the waiting card the save made, and says what
 * became of the invoice. Empty when there is nothing to say.
 */
export async function fileInvoicePhotos(
  t: Dictionary,
  invoice: InvoiceOutcome | undefined,
  uploads: { queued: unknown[]; upload: (url: string) => Promise<{ failed: number | boolean; held?: number; errors?: string[] }> },
): Promise<string> {
  const o = t.deliveries.invoice;
  const said = invoice && invoice.state !== "none" ? o[invoice.state] : "";
  if (uploads.queued.length === 0) return said;
  const url = invoice?.billId ? `/api/bills/bill/${invoice.billId}` : invoice?.cardId ? `/api/bills/bill_inbox/${invoice.cardId}` : null;
  if (!url) return [said, o.photoNotAdded].filter(Boolean).join(" ");
  const filed = await uploads.upload(url);
  // A kept photo is never reported as added (#hldrs t4): it is held, and will be filed on this same bill or card once Drive is back.
  const kept = filed.held ? (invoice?.billId ? o.photoHeldBill : o.photoHeldCard) : "";
  // A full or expired holding area answers in its own words (the route's sentence); any other failure keeps the usual one.
  const failedText = filed.failed ? (filed.errors?.find(Boolean) ?? t.bills.photo.failed) : "";
  return [said, kept, failedText].filter(Boolean).join(" ");
}
