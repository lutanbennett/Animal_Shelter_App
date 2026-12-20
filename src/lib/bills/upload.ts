import { uploadFileName } from "@/lib/google/drive-names";
import "server-only";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MAX_UPLOAD_BYTES } from "@/lib/uploads/limits";
import { checkFileSignature, formatNames } from "@/lib/uploads/file-signature";
import { getT } from "@/lib/i18n/get-t";
import { dbRefusal } from "@/lib/db-refusal";
import { can, type Permissions } from "@/lib/permissions/can";
import { canUseBills } from "@/lib/bills/access";
import { loadPermissions } from "@/lib/permissions/load";
import { getDriveClient, ensureBillsFolder, uploadImageToFolder } from "@/lib/google/drive";
import { driveImageUrl } from "@/lib/google/drive-client";
import { refuseCrossSite } from "@/lib/auth/same-origin";
import { todayIso } from "@/lib/format";
import { holdableUpload, holdRecordUpload, markUploadConnected } from "@/lib/holding/app-holding";
import { billAttachmentDate, billNameDate, billFolderPath, postedBillDate, type BillDateColumns } from "@/lib/bills/date-precision";

// bill is a filed bill, which takes further pages; bill_inbox is a card waiting for review.
export const BILL_OWNER_TYPES = ["stock_receipt", "stock_delivery", "clinic_visit", "bill_inbox", "bill", "bill_remittance"] as const;
export type BillOwnerType = (typeof BILL_OWNER_TYPES)[number];

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
]);

/** The same question the database asks (bill_owner_can, 0189), so a refusal comes before Drive is touched. */
export function mayFileBill(perms: Permissions | null, owner: BillOwnerType): boolean {
  if (!perms) return false;
  const delivery = can(perms, "stock.delivery");
  const visits = can(perms, "medical.visits", "edit");
  if (owner === "stock_receipt" || owner === "stock_delivery") return delivery;
  if (owner === "clinic_visit") return visits;
  if (owner === "bill") return can(perms, "bills.all");
  // A repayment's transfer slip (0553).
  if (owner === "bill_remittance") return can(perms, "bills.reimburse");
  // A waiting card: also the invoice of a delivery the login received (0530). Which card is the database's to decide.
  return canUseBills(perms) || delivery;
}

/** Reads and checks the posted file; the response is set when it is refused. */
export async function readBillFile(
  request: Request,
): Promise<{ file: File; mimeType: string; billDate: BillDateColumns } | { response: NextResponse }> {
  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { response: NextResponse.json({ error: (await getT()).t.uploads.errors.noFile }, { status: 400 }) };
  }
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return {
      response: NextResponse.json({ error: `Unsupported file type: ${file.type || "unknown"}.` }, { status: 400 }),
    };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { response: NextResponse.json({ error: (await getT()).t.uploads.errors.tooLarge }, { status: 400 }) };
  }
  // The browser's type is a guess from the name; the bytes decide (file-signature.ts).
  const mimeType = await checkFileSignature(file, ALLOWED_MIME_TYPES);
  if (!mimeType) {
    const { t } = await getT();
    return {
      response: NextResponse.json(
        { error: t.uploads.notReadable(file.name, formatNames(ALLOWED_MIME_TYPES)) },
        { status: 400 },
      ),
    };
  }
  // The bill's own date, if the caller knows it (#bldat); otherwise today, as before.
  const billDate = postedBillDate(formData.get("billDate"), formData.get("datePrecision"), todayIso());
  if (!billDate) {
    return { response: NextResponse.json({ error: (await getT()).t.uploads.errors.dateTakenInvalid }, { status: 400 }) };
  }
  return { file, mimeType, billDate };
}

export async function refuseUnlessAllowed(request: Request, owner: BillOwnerType): Promise<NextResponse | null> {
  const crossSite = refuseCrossSite(request);
  if (crossSite) return crossSite;
  if (!mayFileBill(await loadPermissions(), owner)) {
    const { t } = await getT();
    return NextResponse.json({ error: t.photos.errors.notAuthorized }, { status: 403 });
  }
  return null;
}

/**
 * Drive first, then the row through record_attachment() (0190). A failed row
 * removes the file again so Drive holds no orphan.
 */
export async function fileBillPhoto(
  owner: BillOwnerType,
  ownerId: string,
  file: File,
  mimeType: string,
  billDate: BillDateColumns = postedBillDate(null, null, todayIso())!,
  purpose: "bill" | "payment_slip" = "bill",
  /** Hold the file while Drive is disconnected (#hldrs t4): only a bill's or a waiting card's own photo, never a slip, a visit's bill or a repayment. */
  holds = false,
): Promise<NextResponse> {
  const supabase = await createClient();
  const drive = getDriveClient();
  let folderId: string;
  try {
    folderId = await ensureBillsFolder(drive, billFolderPath(billDate));
  } catch (err) {
    // The shelter's Drive is DISCONNECTED (not never connected): keep the file for THIS bill or card; the drain files it there. Never a card of its own.
    if (!holds || purpose !== "bill" || (owner !== "bill" && owner !== "bill_inbox") || !holdableUpload(err)) throw err;
    return holdBillPhoto(supabase, owner, ownerId, file, mimeType, billDate);
  }
  const fileName = uploadFileName({ type: purpose === "payment_slip" ? "Payment slip" : "Bill", originalName: file.name, ...billNameDate(billDate) });
  const driveFileId = await uploadImageToFolder(drive, folderId, { name: fileName, mimeType, content: file });

  const { data, error } = await supabase.rpc("record_attachment", {
    p_owner_type: owner,
    p_owner_id: ownerId,
    p_drive_file_id: driveFileId,
    p_file_name: fileName,
    p_date_taken: billAttachmentDate(billDate),
    p_purpose: purpose,
  });
  const row = (data as { attachment: { id: string } }[] | null)?.[0];
  if (error || !row) {
    try {
      await drive.deleteFile(driveFileId);
    } catch {
      // Best effort.
    }
    // record_attachment raises keys since 0365; dbRefusal() words them in the reader's language. A missing row carries no error, so it keeps the generic words.
    const { t } = await getT();
    const words = error ? dbRefusal("bills.upload.record", error, t).error : t.uploads.errors.couldNotRecordFile;
    return NextResponse.json({ error: words }, { status: 500 });
  }
  await markUploadConnected();
  return NextResponse.json({
    attachmentId: row.attachment.id,
    driveFileId,
    fileName,
    mimeType,
    fileUrl: driveImageUrl(driveFileId),
  });
}

/** The bill or card must exist for this login (its own select policy decides) before anything is kept for it. */
async function holdBillPhoto(supabase: Awaited<ReturnType<typeof createClient>>, owner: "bill" | "bill_inbox", ownerId: string, file: File, mimeType: string, billDate: BillDateColumns): Promise<NextResponse> {
  const { t } = await getT();
  // A bill is read as the login (bills.all). A card is asked through may_see_bill_card (0530): a delivery login cannot select its own card, only add to it.
  const known = owner === "bill"
    ? !!(await supabase.from("bills").select("id").eq("id", ownerId).limit(1)).data?.length
    : (await supabase.rpc("may_see_bill_card", { p_card: ownerId })).data === true;
  if (!known) return NextResponse.json({ error: t.uploads.errors.couldNotRecordFile }, { status: 404 });
  const held = await holdRecordUpload(file, mimeType, { type: owner, id: ownerId, date: billDate.bill_date ?? todayIso(), note: null });
  if (held === "held" || held === "already") return NextResponse.json({ held: true }, { status: 202 });
  return NextResponse.json({ error: t.refusals[held === "full" ? "held_files.full" : "held_files.expired"]() }, { status: 503 });
}
