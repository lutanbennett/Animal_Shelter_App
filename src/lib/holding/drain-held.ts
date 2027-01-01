import { looksLikeSlip } from "@/lib/bills/email-intake";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DriveApiError, findOrCreateFolder, findOrCreateFolderPath, getDriveClient, getPlatformDriveClient, ensureBillsFolder, ensureMedicalInboxFolder, ensureResidentPhotosFolder, ensureResidentMedicalFolder, syncMaintenanceJobFolder, uploadImageToFolder } from "@/lib/google/drive";
import { medicalSubFolder } from "@/lib/google/drive-client";
import { uploadFileName } from "@/lib/google/drive-names";
import { billAttachmentDate, billFolderPath, billNameDate, postedBillDate } from "@/lib/bills/date-precision";
import { heldBillTarget } from "./held-bill-owner";
import { heldPendingTarget } from "./held-pending-photo";
import { driveRootFolderId } from "@/lib/shelter-settings";
import { NO_PLACE_FOLDER, UNSORTED_PHOTOS_PATH } from "@/lib/google/drive-folders";
import { drainOne, type DrainOutcome, type HeldRow } from "./drain-core";

/**
 * Draining the holding area (#emhld t3, docs/decisions/2026-12-18-holding-drain.md): on reconnect, each waiting file moves from the
 * platform's Drive into the shelter's own and its triage inbox, once, and the held copy goes only after that. Called with the shelter's
 * Drive working (the acting identity is the request's shelter), so a failure here is a Drive failure and the file simply waits.
 */
type Row = HeldRow & {
  shelter_id: string; received_at: string; email_from: string | null; email_to: string | null; email_subject: string | null; email_message_id: string | null;
  uploaded_by: string | null; file_name: string | null; mime_type: string | null; size_bytes: number;
  record_folder: string | null; record_phase: string | null; record_profile: boolean;
  maintenance_id: string | null; record_owner_type: string | null; record_owner_id: string | null; record_date: string | null; record_note: string | null; record_zone_id: string | null;
  supplier_id: string | null; email_sender_check: string | null; email_auth_results: string | null; email_received_at: string | null;
};

/**
 * A held page of a clinic visit's doctor's report (#emhld t7): filed where the live route files it (the resident's Medical photos folder) and
 * recorded as the report attachment, under the held row's own id so a retry meets it. The route asked the visit's card when it was taken; the
 * drain has no login, so it checks only that the visit is still this shelter's.
 */
async function fileRecordPage(db: SupabaseClient, drive: ReturnType<typeof getDriveClient>, row: Row, mimeType: string, name: string, content: Blob) {
  if (!row.record_owner_id && row.record_owner_type !== "pending_photo") throw new Error("held record has no owner");
  if (row.record_owner_type === "blood_test" || row.record_owner_type === "procedure") return fileMedicalRecordPage(db, drive, row, mimeType, name, content);
  if (row.record_owner_type === "maintenance_job") return fileJobPhoto(db, drive, row, mimeType, name, content);
  if (row.record_owner_type === "pending_photo") return filePendingPhoto(db, drive, row, mimeType, name, content);
  if (row.record_owner_type === "resident_photo") return fileResidentPhoto(db, drive, row, mimeType, name, content);
  if (row.record_owner_type === "bill" || row.record_owner_type === "bill_inbox") return fileBillPhotoHeld(db, drive, row, mimeType, name, content);
  if (row.record_owner_type !== "clinic_visit") throw new Error("held record has an owner type this drain does not know");
  const { data: have } = await db.from("attachments").select("id").eq("id", row.id).limit(1);
  if (have?.length) return;
  const { data: visits, error: ve } = await db
    .from("clinic_visits")
    .select("id, appointment_date, residents(id, name, resident_code, drive_folder_id)")
    .eq("id", row.record_owner_id)
    .eq("shelter_id", row.shelter_id)
    .limit(1)
    .returns<{ id: string; appointment_date: string; residents: { id: string; name: string; resident_code: string; drive_folder_id: string | null } | null }[]>();
  if (ve) throw new Error(ve.message);
  const resident = visits?.[0]?.residents;
  if (!visits?.[0] || !resident) throw new Error("the clinic visit this file was for is gone");
  const date = row.record_date ?? row.received_at.slice(0, 10);
  const { residentFolderId, uploadFolderId, isNewResidentFolder } = await ensureResidentPhotosFolder(drive, resident, "Medical", date);
  if (isNewResidentFolder) await db.from("residents").update({ drive_folder_id: residentFolderId }).eq("id", resident.id);
  const fileName = uploadFileName({ type: "Doctor report", originalName: name, date });
  const driveFileId = await uploadImageToFolder(drive, uploadFolderId, { name: fileName, mimeType, content });
  const { error: ae } = await db.from("attachments").insert({
    id: row.id, owner_type: "clinic_visit", owner_id: row.record_owner_id, drive_file_id: driveFileId, file_name: fileName, sub_folder: "Medical",
    date_taken: date, purpose: "report", caption: row.record_note, uploaded_by: row.uploaded_by,
  });
  if (ae) {
    await drive.deleteFile(driveFileId).catch(() => {});
    if (ae.code !== "23505") throw new Error(ae.message);
  }
}

/** Records the attachment under the held row's own id; a retry meets 23505 and the Drive copy just made is removed. */
async function recordAttachment(db: SupabaseClient, drive: ReturnType<typeof getDriveClient>, driveFileId: string, values: Record<string, unknown>) {
  const { error } = await db.from("attachments").insert({ ...values, drive_file_id: driveFileId });
  if (error) {
    await drive.deleteFile(driveFileId).catch(() => {});
    if (error.code !== "23505") throw new Error(error.message);
  }
}

/**
 * A held blood test report or procedure file (#emhld t17): the Medical folder, as the live routes file it. A blood test may be filed for a deceased
 * resident (0577); a procedure may not (the deceased lock, 0026), so it keeps waiting with that reason.
 */
async function fileMedicalRecordPage(db: SupabaseClient, drive: ReturnType<typeof getDriveClient>, row: Row, mimeType: string, name: string, content: Blob) {
  const isBlood = row.record_owner_type === "blood_test";
  const { data: have } = await db.from("attachments").select("id").eq("id", row.id).limit(1);
  if (have?.length) return;
  type Rec = { id: string; date: string; residents: { id: string; name: string; resident_code: string; drive_folder_id: string | null } | null };
  const resCols = "residents(id, name, resident_code, drive_folder_id)";
  const q = isBlood
    ? db.from("blood_tests").select(`id, date, blood_test_types(name), ${resCols}`)
    : db.from("procedures").select(`id, date, procedure_types(name), ${resCols}`);
  const { data: recs, error } = await q.eq("id", row.record_owner_id!).eq("shelter_id", row.shelter_id).limit(1).returns<(Rec & Record<string, unknown>)[]>();
  if (error) throw new Error(error.message);
  const rec = recs?.[0];
  if (!rec || !rec.residents) throw new Error(`the ${isBlood ? "blood test" : "procedure"} this file was for is gone`);
  const typeRel = rec[isBlood ? "blood_test_types" : "procedure_types"] as { name: string } | null | undefined;
  const typeName = typeRel?.name ?? (isBlood ? "Blood test" : "Procedure");
  if (!isBlood) {
    const { data: st } = await db.from("resident_current_state").select("is_deceased").eq("resident_id", rec.residents.id).limit(1).returns<{ is_deceased: boolean }[]>();
    if (st?.[0]?.is_deceased) throw new Error("the resident has died, so a procedure takes no new file");
  }
  const { residentFolderId, uploadFolderId, isNewResidentFolder } = await ensureResidentMedicalFolder(drive, rec.residents, rec.date);
  if (isNewResidentFolder) await db.from("residents").update({ drive_folder_id: residentFolderId }).eq("id", rec.residents.id);
  const fileName = uploadFileName({ type: typeName, originalName: name, date: rec.date });
  const driveFileId = await uploadImageToFolder(drive, uploadFolderId, { name: fileName, mimeType, content });
  await recordAttachment(db, drive, driveFileId, {
    id: row.id, owner_type: row.record_owner_type, owner_id: rec.id, file_name: fileName, date_taken: rec.date, uploaded_by: row.uploaded_by,
    ...(isBlood ? {} : { sub_folder: medicalSubFolder(rec.date) }),
  });
}

/** A held photo of a maintenance job (#emhld t17): the job's own Drive folder, and the phase it was taken for. */
async function fileJobPhoto(db: SupabaseClient, drive: ReturnType<typeof getDriveClient>, row: Row, mimeType: string, name: string, content: Blob) {
  const { data: have } = await db.from("attachments").select("id").eq("id", row.id).limit(1);
  if (have?.length) return;
  const { data: jobs, error } = await db
    .from("maintenance")
    .select("id, job_code, title, drive_folder_id, zones(name), enclosures(name)")
    .eq("id", row.record_owner_id!)
    .eq("shelter_id", row.shelter_id)
    .limit(1)
    .returns<{ id: string; job_code: string; title: string; drive_folder_id: string | null; zones: { name: string } | null; enclosures: { name: string } | null }[]>();
  if (error) throw new Error(error.message);
  const job = jobs?.[0];
  if (!job) throw new Error("the maintenance job this file was for is gone");
  const { folderId, isNew } = await syncMaintenanceJobFolder(drive, {
    job_code: job.job_code, title: job.title, zone_name: job.zones?.name ?? "—", enclosure_name: job.enclosures?.name ?? null, drive_folder_id: job.drive_folder_id,
  });
  if (isNew) await db.from("maintenance").update({ drive_folder_id: folderId }).eq("id", job.id);
  const fileName = uploadFileName({ type: "Maintenance", originalName: name, date: row.record_date ?? row.received_at.slice(0, 10) });
  const driveFileId = await uploadImageToFolder(drive, folderId, { name: fileName, mimeType, content });
  await recordAttachment(db, drive, driveFileId, {
    id: row.id, owner_type: "maintenance", owner_id: job.id, file_name: fileName, phase: row.record_phase === "after" ? "after" : "before", uploaded_by: row.uploaded_by,
  });
}

/**
 * A held resident photo (#emhld t17). THE ONE THAT CAN LEAK, and it does not: the row is inserted by the service role, which 0346 stamps UNAPPROVED
 * for owner type resident (only a Medical-folder file is approved on save, which is the live upload's own rule), so the photo waits in the approval
 * queue and reaches no public view until a person approves it. The profile photo is set only if the resident still has none, as record_attachment() does.
 */
async function fileResidentPhoto(db: SupabaseClient, drive: ReturnType<typeof getDriveClient>, row: Row, mimeType: string, name: string, content: Blob) {
  const { data: have } = await db.from("attachments").select("id").eq("id", row.id).limit(1);
  if (have?.length) return;
  const { data: res, error } = await db
    .from("residents")
    .select("id, name, resident_code, drive_folder_id")
    .eq("id", row.record_owner_id!)
    .eq("shelter_id", row.shelter_id)
    .limit(1)
    .returns<{ id: string; name: string; resident_code: string; drive_folder_id: string | null }[]>();
  if (error) throw new Error(error.message);
  const resident = res?.[0];
  if (!resident) throw new Error("the resident this photo was for is gone");
  const folder = row.record_folder ?? "";
  const date = row.record_date ?? row.received_at.slice(0, 10);
  const { residentFolderId, uploadFolderId, isNewResidentFolder } = await ensureResidentPhotosFolder(drive, resident, folder, date);
  if (isNewResidentFolder) await db.from("residents").update({ drive_folder_id: residentFolderId }).eq("id", resident.id);
  const fileName = uploadFileName({ type: `${folder} photo`, originalName: name, date });
  const driveFileId = await uploadImageToFolder(drive, uploadFolderId, { name: fileName, mimeType, content });
  await recordAttachment(db, drive, driveFileId, {
    id: row.id, owner_type: "resident", owner_id: resident.id, file_name: fileName, sub_folder: folder, date_taken: date, caption: row.record_note, uploaded_by: row.uploaded_by,
  });
  if (row.record_profile && folder.toLowerCase() !== "medical") {
    await db.from("residents").update({ profile_photo_drive_file_id: driveFileId }).eq("id", resident.id).is("profile_photo_drive_file_id", null);
  }
}

/**
 * A held photo with no resident (#hldrs t3, 0587): filed ONCE where /api/photos/pending files it (Unsorted/<enclosure>, or the no-place folder), and the one pending_photos
 * row made under the held row's own id, so a second pass meets it. NOT public and on no resident: that table has no approval state and no public view reads it.
 * The row is the person who took it (uploaded_by), as the live route's login-made row is. An enclosure gone since is filed under no place, never lost (heldPendingTarget).
 */
async function filePendingPhoto(db: SupabaseClient, drive: ReturnType<typeof getDriveClient>, row: Row, mimeType: string, name: string, content: Blob) {
  const { data: have } = await db.from("pending_photos").select("id").eq("id", row.id).limit(1);
  if (have?.length) return;
  if (!row.uploaded_by) throw new Error("the person who took this photo is no longer known, so it cannot be filed");
  let enclosure: { id: string; name: string } | null = null;
  if (row.record_owner_id) {
    const { data, error } = await db.from("enclosures").select("id, name").eq("id", row.record_owner_id).eq("shelter_id", row.shelter_id).limit(1).returns<{ id: string; name: string }[]>();
    if (error) throw new Error(error.message);
    enclosure = data?.[0] ?? null;
  }
  // With no enclosure, the zone (0679), by the same rule: renamed follows, removed is filed under no place.
  let zone: { id: string; name: string } | null = null;
  if (!row.record_owner_id && row.record_zone_id) {
    const { data, error } = await db.from("zones").select("id, name").eq("id", row.record_zone_id).eq("shelter_id", row.shelter_id).limit(1).returns<{ id: string; name: string }[]>();
    if (error) throw new Error(error.message);
    zone = data?.[0] ?? null;
  }
  const target = row.record_owner_id
    ? heldPendingTarget(row.record_owner_id, enclosure, NO_PLACE_FOLDER)
    : heldPendingTarget(row.record_zone_id, zone, NO_PLACE_FOLDER);
  const photoType = row.record_folder ?? "Shelter";
  const rootId = await driveRootFolderId();
  if (!rootId) throw new Error("GOOGLE_DRIVE_ROOT_FOLDER_ID is not configured.");
  const holdingId = await findOrCreateFolderPath(drive, rootId, UNSORTED_PHOTOS_PATH);
  const folderId = await findOrCreateFolder(drive, holdingId, target.folderName);
  const date = row.record_date ?? row.received_at.slice(0, 10);
  const fileName = uploadFileName({ type: `${photoType} photo`, originalName: name, date });
  const driveFileId = await uploadImageToFolder(drive, folderId, { name: fileName, mimeType, content });
  const { error } = await db.from("pending_photos").insert({
    id: row.id, shelter_id: row.shelter_id, enclosure_id: row.record_owner_id ? target.enclosureId : null, zone_id: zone?.id ?? null,
    photo_type: photoType, media_kind: mimeType.startsWith("video/") ? "video" : "photo", drive_file_id: driveFileId, file_name: fileName, taken_at: row.received_at, uploaded_by: row.uploaded_by,
  });
  if (error) {
    await drive.deleteFile(driveFileId).catch(() => {});
    if (error.code !== "23505") throw new Error(error.message);
  }
}

/**
 * A held photo of a bill, or of the waiting card a delivery made (#hldrs t4): filed ONCE, on the bill or card it was taken for, as the live route files it
 * (the Bills folder for the bill's own date, purpose 'bill'), under the held row's own id so a retry meets it. NEVER a new card: this does not touch bills_inbox rows.
 *  - the card was finished into a bill before Drive came back: the photo follows it, onto the bill (the card's bill_id);
 *  - the card was rejected: the photo is filed on the rejected card, where its other photos are kept;
 *  - the bill was voided: filed on it all the same, so the evidence stays with the record;
 *  - the card or bill is gone: it throws, so the file keeps waiting with that reason in last_error (never dropped silently).
 */
async function fileBillPhotoHeld(db: SupabaseClient, drive: ReturnType<typeof getDriveClient>, row: Row, mimeType: string, name: string, content: Blob) {
  const { data: have } = await db.from("attachments").select("id").eq("id", row.id).limit(1);
  if (have?.length) return;
  type Cols = { bill_date: string | null; bill_period?: string | null; date_precision?: string | null };
  type CardRow = { id: string; bill_id: string | null; rejected_at: string | null; bill_date: string | null };
  const held = { type: row.record_owner_type === "bill" ? ("bill" as const) : ("bill_inbox" as const), id: row.record_owner_id! };
  const today = row.record_date ?? row.received_at.slice(0, 10);
  let card: CardRow | null = null as CardRow | null;
  if (held.type === "bill_inbox") {
    const { data, error } = await db.from("bills_inbox").select("id, bill_id, rejected_at, bill_date").eq("id", held.id).eq("shelter_id", row.shelter_id).limit(1)
      .returns<CardRow[]>();
    if (error) throw new Error(error.message);
    card = data?.[0] ?? null;
  }
  const billId = held.type === "bill" ? held.id : card?.bill_id ?? null;
  let bill: (Cols & { id: string; voided_at: string | null }) | null = null;
  if (billId) {
    const { data, error } = await db.from("bills").select("id, bill_date, bill_period, date_precision, voided_at").eq("id", billId).eq("shelter_id", row.shelter_id).limit(1)
      .returns<(Cols & { id: string; voided_at: string | null })[]>();
    if (error) throw new Error(error.message);
    bill = data?.[0] ?? null;
  }
  const target = heldBillTarget(held, card, bill);
  if (target.kind === "gone") throw new Error(`the ${target.what === "card" ? "waiting bill card" : "bill"} this photo was for is gone`);
  const ownerType = target.kind === "bill" ? "bill" : "bill_inbox";
  const ownerId = target.id;
  const cols: Cols | undefined = target.kind === "bill" ? (bill ?? undefined) : { bill_date: card?.bill_date ?? null };
  const precision = cols?.date_precision === "month" || cols?.date_precision === "year" || cols?.date_precision === "none" ? cols.date_precision : "day";
  const billDate = postedBillDate(precision === "day" ? (cols?.bill_date ?? today) : (cols?.bill_period ?? cols?.bill_date ?? today), precision, today) ?? postedBillDate(null, null, today)!;
  const folderId = await ensureBillsFolder(drive, billFolderPath(billDate));
  const fileName = uploadFileName({ type: "Bill", originalName: name, ...billNameDate(billDate) });
  const driveFileId = await uploadImageToFolder(drive, folderId, { name: fileName, mimeType, content });
  await recordAttachment(db, drive, driveFileId, {
    id: row.id, owner_type: ownerType, owner_id: ownerId, file_name: fileName, date_taken: billAttachmentDate(billDate), purpose: "bill", uploaded_by: row.uploaded_by,
  });
}

const isGone = (err: unknown) => err instanceof DriveApiError && err.status === 404;

export async function drainHeldFiles(db: SupabaseClient, shelterId: string, limit = 3): Promise<Record<DrainOutcome, number>> {
  const total: Record<DrainOutcome, number> = { filed: 0, cleaned: 0, left: 0, failed: 0 };
  const { data, error } = await db
    .from("held_files")
    .select("*")
    .eq("shelter_id", shelterId)
    .in("inbox", ["bills", "medical", "record"])
    .is("held_copy_deleted_at", null)
    .order("received_at")
    .limit(limit);
  if (error) throw new Error(`holding drain: ${error.message}`);
  const platform = getPlatformDriveClient();
  const shelterDrive = getDriveClient();
  for (const row of (data ?? []) as Row[]) {
    const mark = (patch: Record<string, unknown>) => async () => {
      const { error: e } = await db.from("held_files").update(patch).eq("id", row.id);
      if (e) throw new Error(e.message);
    };
    const outcome = await drainOne(row, {
      download: async (id) => {
        const d = await platform.downloadFile(id);
        return new Blob([d.body], { type: row.mime_type ?? d.contentType });
      },
      fileIntoInbox: async (_r, content) => {
        const mimeType = row.mime_type ?? "application/octet-stream";
        const name = row.file_name ?? "file";
        if (row.inbox === "bills") {
          const billDate = postedBillDate(null, null, row.received_at.slice(0, 10))!;
          // The same card the live email path makes, plus the sender result recorded on arrival (0565). The card takes the held row's id.
          const { error: e } = await db.from("bills_inbox").insert({
            id: row.id,
            shelter_id: shelterId,
            source: row.email_message_id || !row.uploaded_by ? "email" : "app",
            taken_by: row.email_message_id ? null : row.uploaded_by,
            email_from: row.email_from,
            email_subject: row.email_subject,
            email_received_at: row.email_received_at,
            email_message_id: row.email_message_id,
            supplier_id: row.supplier_id,
            maintenance_id: row.maintenance_id,
            email_sender_check: row.email_sender_check,
            email_auth_results: row.email_auth_results,
            is_slip: row.email_message_id ? looksLikeSlip(row.email_subject, row.supplier_id != null) : false,
          });
          if (e && e.code !== "23505") throw new Error(e.message);
          const { data: have } = await db.from("attachments").select("id").eq("owner_type", "bill_inbox").eq("owner_id", row.id).limit(1);
          if (have?.length) return;
          const folderId = await ensureBillsFolder(shelterDrive, billFolderPath(billDate));
          const fileName = uploadFileName({ type: "Bill", originalName: name, ...billNameDate(billDate) });
          const driveFileId = await uploadImageToFolder(shelterDrive, folderId, { name: fileName, mimeType, content });
          const { error: ae } = await db.from("attachments").insert({ owner_type: "bill_inbox", owner_id: row.id, drive_file_id: driveFileId, file_name: fileName, date_taken: billAttachmentDate(billDate), uploaded_by: row.uploaded_by });
          if (ae) {
            await shelterDrive.deleteFile(driveFileId).catch(() => {});
            throw new Error(ae.message);
          }
          return;
        }
        if (row.inbox === "record") return fileRecordPage(db, shelterDrive, row, mimeType, name, content);
        const { data: have } = await db.from("medical_inbox").select("id").eq("id", row.id).limit(1);
        if (have?.length) return;
        const folderId = await ensureMedicalInboxFolder(shelterDrive, row.received_at.slice(0, 7));
        const driveFileId = await uploadImageToFolder(shelterDrive, folderId, { name, mimeType, content });
        const bytes = new Uint8Array(await content.arrayBuffer());
        const { error: me } = await db.from("medical_inbox").insert({
          id: row.id, shelter_id: shelterId, source: row.email_message_id ? "email" : "app", received_at: row.received_at,
          email_from: row.email_from, email_to: row.email_to, email_subject: row.email_subject, email_message_id: row.email_message_id,
          drive_file_id: driveFileId, file_name: name, mime_type: mimeType, size_bytes: row.size_bytes,
          fields: { sha256: createHash("sha256").update(bytes).digest("hex") },
        });
        if (me) {
          await shelterDrive.deleteFile(driveFileId).catch(() => {});
          if (me.code !== "23505") throw new Error(me.message);
        }
      },
      markFiled: () => mark({ filed_at: new Date().toISOString(), filed_to_id: row.id, last_error: null })(),
      deleteHeldCopy: async (id) => {
        try {
          await platform.deleteFile(id);
        } catch (err) {
          if (!isGone(err)) throw err;
        }
      },
      markCopyDeleted: () => mark({ held_copy_deleted_at: new Date().toISOString() })(),
      recordError: (_r, message) => mark({ last_error: message.slice(0, 1000) })(),
    });
    total[outcome] += 1;
  }
  return total;
}
