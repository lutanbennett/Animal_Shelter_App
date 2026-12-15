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
import { billAttachmentDate, billFolderPath, postedBillDate, type BillDateColumns } from "@/lib/bills/date-precision";

// general_bill is accepted since /bills/general shows a filed general bill with its pages and offers "add a page" (a second page can
// arrive after the bill is filed). Before that a multi-page bill got all its pages while still a card in the Bills inbox (bill_inbox,
// below) and filing moved them across. The database accepts the owner (0306, bill_owner_can) and bills.general reads it (0317).
export const BILL_OWNER_TYPES = ["stock_receipt", "stock_delivery", "clinic_visit", "bill_inbox", "maintenance_bill", "utility_bill", "general_bill", "bill"] as const;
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
  if (owner === "maintenance_bill") return can(perms, "maintenance.bills");
  if (owner === "utility_bill") return can(perms, "bills.utilities");
  if (owner === "general_bill") return can(perms, "bills.general");
  if (owner === "bill") return can(perms, "bills.all");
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
): Promise<NextResponse> {
  const supabase = await createClient();
  const drive = getDriveClient();
  const folderId = await ensureBillsFolder(drive, billFolderPath(billDate));
  const driveFileId = await uploadImageToFolder(drive, folderId, { name: file.name, mimeType, content: file });

  const { data, error } = await supabase.rpc("record_attachment", {
    p_owner_type: owner,
    p_owner_id: ownerId,
    p_drive_file_id: driveFileId,
    p_file_name: file.name,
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
  return NextResponse.json({
    attachmentId: row.attachment.id,
    driveFileId,
    fileName: file.name,
    mimeType,
    fileUrl: driveImageUrl(driveFileId),
  });
}
