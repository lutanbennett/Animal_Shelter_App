import { uploadFileName } from "@/lib/google/drive-names";
import "server-only";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getT } from "@/lib/i18n/get-t";
import { dbRefusal, REFUSAL_KEY } from "@/lib/db-refusal";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { refreshDeceasedArchiveIfNeeded } from "@/lib/archive/refresh-deceased-archive";
import { ensureBillsFolder, ensureResidentPhotosFolder, ensureUploadsFolder, getDriveClient } from "@/lib/google/drive";
import { driveImageUrl, photoCategoriesFor, type PhotoCategory } from "@/lib/google/drive-client";
import { mayFileBill } from "@/lib/bills/upload";
import { BILL_TYPES } from "@/lib/uploads/document-types";
import { todayIso } from "@/lib/format";
import { billAttachmentDate, billNameDate, billFolderPath, postedBillDate, type BillDateColumns } from "@/lib/bills/date-precision";
import { dbErrorTextOrNull } from "@/lib/db-error-text";
import { moveThenMakeCard } from "@/lib/uploads/move-first";

type Up = { id: string; chosen_type: string; drive_file_id: string; file_name: string; mime_type: string; uploaded_at: string };
type Input = { ownerId: string; category: unknown; dateTaken: unknown; billDate?: unknown; datePrecision?: unknown; paidByTaker?: boolean; amount?: unknown; supplierId?: unknown; words?: unknown; fromWords?: unknown };

/** #updct t5: what the Add a file form filled for a bill. prefill keeps the words and which values came from them, not from typing. */
function billValues(input: Input, billDate: BillDateColumns) {
  const out: Record<string, unknown> = {};
  if (typeof input.billDate === "string" && input.billDate && billDate.bill_date) out.bill_date = billDate.bill_date;
  if (typeof input.amount === "string" && /^\d{1,9}(\.\d{1,2})?$/.test(input.amount)) out.amount = input.amount;
  if (typeof input.supplierId === "string" && UUID.test(input.supplierId)) out.supplier_id = input.supplierId;
  const words = typeof input.words === "string" ? input.words.trim().slice(0, 1000) : "";
  if (words) {
    const fromWords = Array.isArray(input.fromWords) ? input.fromWords.filter((f) => f === "bill_date" || f === "amount" || f === "supplier_id") : [];
    out.note = words;
    out.prefill = { words, fromWords };
  }
  return out;
}
const IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Files a STAGED bill or photo BY REFERENCE onto the record its own unchanged route would have made: the file is moved out of
 * Uploads/ (same Drive id) and handed to record_attachment(), the RPC /api/bills/new, /api/residents/[id]/photos and
 * /api/photos/shelter/[id] already call. The same activity check runs before Drive is touched, and the same database refusals apply.
 * Returns the response, plus the record link to write onto document_uploads on success.
 */
export async function fileOlderType(
  supabase: SupabaseClient,
  up: Up,
  input: Input,
): Promise<{ response: NextResponse; link?: { kind: "bills_inbox" | "attachments"; id: string } }> {
  const { t } = await getT();
  const refuse = (error: string, status: number) => ({ response: NextResponse.json({ error }, { status }) });
  const perms = await loadPermissions();
  const drive = getDriveClient();
  const stagingId = await ensureUploadsFolder(drive, up.uploaded_at.slice(0, 7));
  const isBill = (BILL_TYPES as readonly string[]).includes(up.chosen_type);

  if (!isBill && !IMAGE_MIMES.has(up.mime_type)) {
    return refuse(t.uploads.notReadable(up.file_name, "JPEG, PNG, WebP, HEIC"), 400);
  }

  async function moveBack(from: string) {
    try {
      await drive.moveFile({ fileId: up.drive_file_id, addParents: stagingId, removeParents: from });
    } catch {
      // Best effort: a refused record leaves the file findable in Uploads and the row unlinked.
    }
  }

  if (isBill) {
    if (!mayFileBill(perms, "bill_inbox")) return refuse(t.photos.errors.notAuthorized, 403);
    const billDate = postedBillDate(input.billDate, input.datePrecision, todayIso());
    if (!billDate) return refuse(t.uploads.errors.dateTakenInvalid, 400);
    // The file moves BEFORE the card is made (#updct t9): a move that fails leaves no card, so trying again cannot make a second.
    const folderId = await ensureBillsFolder(drive, billFolderPath(billDate));
    const billName = uploadFileName({ type: "Bill", originalName: up.file_name, ...billNameDate(billDate) });
    const { data: card, error: cardError } = await moveThenMakeCard({
      move: () => drive.moveFile({ fileId: up.drive_file_id, addParents: folderId, removeParents: stagingId, name: billName }),
      moveBack: () => moveBack(folderId),
      makeCard: async () => await supabase.from("bills_inbox").insert({ ...(input.paidByTaker ? { paid_by_taker: true } : {}), ...billValues(input, billDate) }).select("id").limit(1).returns<{ id: string }[]>(),
    });
    const cardId = card?.[0]?.id;
    if (cardError || !cardId) {
      await moveBack(folderId);
      return refuse((await dbErrorTextOrNull("uploads.attach-older", cardError)) ?? t.uploads.errors.couldNotStartBill, 500);
    }
    const { data, error } = await supabase.rpc("record_attachment", {
      p_owner_type: "bill_inbox",
      p_owner_id: cardId,
      p_drive_file_id: up.drive_file_id,
      p_file_name: billName,
      p_date_taken: billAttachmentDate(billDate),
    });
    const row = (data as { attachment: { id: string } }[] | null)?.[0];
    if (error || !row) {
      await moveBack(folderId);
      await supabase.from("bills_inbox").delete().eq("id", cardId);
      return refuse(error ? dbRefusal("bills.upload.record", error, t).error : t.uploads.errors.couldNotRecordFile, 500);
    }
    return {
      response: NextResponse.json({ cardId, attachmentId: row.attachment.id, fileUrl: driveImageUrl(up.drive_file_id) }),
      link: { kind: "bills_inbox", id: cardId },
    };
  }

  // Photos: the resident is the owner.
  const residentId = input.ownerId;
  if (!UUID.test(residentId)) return refuse(t.uploadCentre.errors.generic, 400);
  const isShelter = up.chosen_type === "shelter_photo";
  const categories = photoCategoriesFor(perms);
  let category: string;
  let dateTaken: string;
  if (isShelter) {
    if (!can(perms, "photos.shelter_add") || !categories.includes("Shelter")) return refuse(t.photos.errors.notAuthorized, 403);
    category = "Shelter";
    dateTaken = todayIso();
  } else {
    if (!can(perms, "photos.resident_add") || categories.length === 0) return refuse(t.photos.errors.notAuthorized, 403);
    category = typeof input.category === "string" ? input.category : "";
    if (categories.length === 1 && category !== categories[0]) return refuse(t.photos.errors.onlyFolder(categories[0]), 403);
    if (!categories.includes(category as PhotoCategory)) return refuse(`Folder must be one of: ${categories.join(", ")}.`, 400);
    if (typeof input.dateTaken !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(input.dateTaken)) return refuse(t.uploads.errors.dateTakenInvalid, 400);
    dateTaken = input.dateTaken;
  }

  let resident: { id: string; name: string; resident_code: string; drive_folder_id: string | null };
  let isDeceased = false;
  if (isShelter) {
    // As /api/photos/shelter/[id]: a volunteer reads only the who-and-where view and two narrow functions (0219).
    const { data: rows } = await supabase
      .from("resident_who_and_where")
      .select("id, name, resident_code, current_status")
      .eq("id", residentId)
      .limit(1)
      .returns<{ id: string; name: string; resident_code: string | null; current_status: string | null }[]>();
    const r = rows?.[0];
    if (!r || !r.resident_code) return refuse(t.uploads.errors.residentNotFound, 404);
    if (r.current_status === "Deceased" || r.current_status === "Adopted") return refuse(t.photos.errors.notAuthorized, 409);
    const { data: fd, error: fe } = await supabase.rpc("shelter_photo_folder", { p_resident_id: residentId });
    const fr = fd as { resident_found: boolean; drive_folder_id: string | null }[] | null;
    if (fe && REFUSAL_KEY.test(fe.message ?? "")) return refuse(dbRefusal("photos.shelter.folder", fe, t).error, 403);
    if (fe || !fr?.[0]?.resident_found) return refuse(t.uploads.errors.residentNotFound, 404);
    resident = { id: residentId, name: r.name, resident_code: r.resident_code, drive_folder_id: fr[0].drive_folder_id };
  } else {
    const [{ data: rr }, { data: st }] = await Promise.all([
      supabase.from("residents").select("id, name, resident_code, drive_folder_id").eq("id", residentId).limit(1).returns<(typeof resident)[]>(),
      supabase.from("resident_current_state").select("is_deceased").eq("resident_id", residentId).limit(1).returns<{ is_deceased: boolean }[]>(),
    ]);
    if (!rr?.[0]) return refuse(t.uploads.errors.residentNotFound, 404);
    resident = rr[0];
    isDeceased = st?.[0]?.is_deceased ?? false; // photos stay open after death, as on the old route
  }

  const target = await ensureResidentPhotosFolder(drive, resident, category, dateTaken);
  if (target.isNewResidentFolder) {
    if (isShelter) {
      const { error } = await supabase.rpc("set_shelter_photo_folder", { p_resident_id: residentId, p_folder_id: target.residentFolderId });
      if (error) return refuse(dbRefusal("photos.shelter.setFolder", error, t).error, 403);
    } else {
      await supabase.from("residents").update({ drive_folder_id: target.residentFolderId }).eq("id", residentId);
    }
  }
  const photoName = uploadFileName({ type: `${category} photo`, originalName: up.file_name, date: dateTaken });
  await drive.moveFile({ fileId: up.drive_file_id, addParents: target.uploadFolderId, removeParents: stagingId, name: photoName });
  const { data, error } = await supabase.rpc("record_attachment", {
    p_owner_type: "resident",
    p_owner_id: residentId,
    p_drive_file_id: up.drive_file_id,
    p_file_name: photoName,
    p_sub_folder: category,
    p_date_taken: dateTaken,
    p_adoption_update_id: null,
  });
  const row = (data as { attachment: { id: string } }[] | null)?.[0];
  if (error || !row) {
    await moveBack(target.uploadFolderId);
    return refuse(error ? dbRefusal(isShelter ? "photos.shelter.record" : "residents.photos.record", error, t).error : t.uploads.errors.couldNotRecordFile, 500);
  }
  if (isDeceased) await refreshDeceasedArchiveIfNeeded(supabase, t, residentId);
  return {
    response: NextResponse.json({ attachmentId: row.attachment.id, fileUrl: driveImageUrl(up.drive_file_id) }),
    link: { kind: "attachments", id: row.attachment.id },
  };
}
