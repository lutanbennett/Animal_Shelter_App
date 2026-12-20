import { NextResponse } from "next/server";
import { withDriveErrors } from "@/lib/google/drive-errors";
import {
  BILL_OWNER_TYPES,
  fileBillPhoto,
  readBillFile,
  refuseUnlessAllowed,
  type BillOwnerType,
} from "@/lib/bills/upload";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Adds one more photo to a bill: a delivery's (`stock_receipt`, or a bill's `stock_delivery`, 0308), a clinic
 * visit's (`clinic_visit`) or a card already in the inbox (`bill_inbox`), for
 * a bill that runs to a second page. The database decides whether the row
 * may exist (record_attachment, then the attachments policies).
 */
async function handlePost(request: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  if (!(BILL_OWNER_TYPES as readonly string[]).includes(kind) || !UUID.test(id)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  const owner = kind as BillOwnerType;
  const refused = await refuseUnlessAllowed(request, owner);
  if (refused) return refused;
  const read = await readBillFile(request);
  if ("response" in read) return read.response;
  // A payment slip (0542) is filed on a bill of the one-bill path only; the database refuses it anywhere else too.
  const wanted = new URL(request.url).searchParams.get("purpose");
  if (wanted !== null && wanted !== "payment_slip") return NextResponse.json({ error: "Not found." }, { status: 404 });
  // A repayment (0553) holds its transfer slip and nothing else.
  if (wanted === "payment_slip" && owner !== "bill" && owner !== "bill_remittance") return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (wanted !== "payment_slip" && owner === "bill_remittance") return NextResponse.json({ error: "Not found." }, { status: 404 });
  return fileBillPhoto(owner, id, read.file, read.mimeType, read.billDate, wanted === "payment_slip" ? "payment_slip" : "bill",
    // Held while Drive is disconnected: a bill's or waiting card's own photo (what the delivery forms file), and nothing else here.
    // A payment slip, a visit's bill, a delivery's own receipt page and a repayment's slip keep refusing, as before (#hldrs t4).
    wanted === null && (owner === "bill" || owner === "bill_inbox"));
}

export const POST = withDriveErrors(handlePost);
