"use server";

// The medical queue (#mdocs t3). ONE DOOR: every file goes down a path a person already uses, under the same policies.
// A vet bill becomes a waiting card in the Bills inbox (never a bill: 0220), a blood test and a procedure are the rows their
// forms write with the file attached by record_attachment(), and a vet report is the clinic visit plus a purpose='report'
// attachment, decided by scripts/lib/visit-report-file.mjs, the same module the folder loader uses.

import { uploadFileName } from "@/lib/google/drive-names";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { runWriteAction, databaseFailure, type ActionResult, type WriteMessages } from "@/lib/action-result";
import { isFutureDate, isIsoDate } from "@/lib/placements/dates";
import { dbRefusal } from "@/lib/db-refusal";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import {
  ensureBillsFolder,
  ensureResidentMedicalFolder,
  ensureResidentPhotosFolder,
  getDriveClient,
} from "@/lib/google/drive";
import { medicalSubFolder } from "@/lib/google/drive-client";
import { billAttachmentDate, billFolderPath, postedBillDate } from "@/lib/bills/date-precision";
import { todayIso } from "@/lib/format";
import { decideVisit, hashMarker, SHELTER_OFFSET } from "../../../../scripts/lib/visit-report-file.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TYPES = { vet_bill: "bills_inbox", blood_test: "blood_tests", procedure_result: "procedures", vet_report: "clinic_visit_report" } as const;
type DocType = keyof typeof TYPES;

export type VisitOption = { id: string; label: string };

export type TriageInput = {
  docType: DocType;
  residentId: string;
  notAboutOneAnimal: boolean;
  date: string;
  typeId: string;
  notes: string;
  /** An existing visit id, "new", or "" for none. */
  visit: string;
  clinicId: string;
  time: string;
};

type Item = {
  id: string;
  drive_file_id: string;
  file_name: string | null;
  email_from: string | null;
  email_subject: string | null;
  email_message_id: string | null;
  received_at: string;
  fields: Record<string, unknown>;
};
type Resident = { id: string; name: string; resident_code: string; drive_folder_id: string | null };
type Made = { id: string } | { error: string };
type Db = Awaited<ReturnType<typeof createClient>>;

const messages = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const localTime = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

async function visitsBetween(supabase: Db, residentId: string, from: string, to: string) {
  const { data } = await supabase
    .from("clinic_visits")
    .select("id, appointment_date, reason, clinics:suppliers(name)")
    .eq("resident_id", residentId)
    .is("archived_at", null)
    .gte("appointment_date", `${from}T00:00:00${SHELTER_OFFSET}`)
    .lte("appointment_date", `${to}T23:59:59${SHELTER_OFFSET}`)
    .order("appointment_date")
    .returns<{ id: string; appointment_date: string; reason: string | null; clinics: { name: string } | null }[]>();
  return data ?? [];
}

/** The visits to offer: that day, and for a blood test or procedure the day before too (as the blood work loader links). */
export async function visitsForTriage(residentId: string, date: string, dayBefore: boolean): Promise<VisitOption[]> {
  if (!can(await loadPermissions(), "medical.triage") || !UUID.test(residentId) || !isIsoDate(date)) return [];
  const rows = await visitsBetween(await createClient(), residentId, dayBefore ? addDays(date, -1) : date, date);
  return rows.map((v) => ({
    id: v.id,
    label: [v.appointment_date.slice(0, 10), localTime(v.appointment_date), v.clinics?.name, v.reason].filter(Boolean).join(" · "),
  }));
}

export async function setAsideMedical(id: string, note: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("medical.triage.setAside", messages(t), { id: requestId, action: "medical.triage.setAside", db: supabase }, async () => {
    if (!can(await loadPermissions(), "medical.triage")) return { ok: false, error: t.common.notAllowed };
    const { error, count } = await supabase
      .from("medical_inbox")
      .update({ set_aside_at: new Date().toISOString(), set_aside_note: note.trim().slice(0, 1000) || null }, { count: "exact" })
      .eq("id", id)
      .is("filed_at", null)
      .is("set_aside_at", null);
    if (error) return databaseFailure("medical.triage.setAside", error, t.common);
    if (!count) return { ok: false, error: t.medicalTriage.gone };
    revalidatePath("/medical/triage");
    return { ok: true };
  });
}

export async function dismissMedicalRefusal(id: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("medical.triage.dismiss", messages(t), { id: requestId, action: "medical.triage.dismiss", db: supabase }, async () => {
    if (!can(await loadPermissions(), "medical.triage")) return { ok: false, error: t.common.notAllowed };
    const { error, count } = await supabase.from("medical_email_refusals").update({ dismissed_at: new Date().toISOString() }, { count: "exact" }).eq("id", id);
    if (error) return databaseFailure("medical.triage.dismiss", error, t.common);
    if (!count) return { ok: false, error: t.medicalTriage.gone };
    revalidatePath("/medical/triage");
    return { ok: true };
  });
}

export async function fileMedicalDocument(id: string, input: TriageInput, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const s = t.medicalTriage;
  const supabase = await createClient();
  return runWriteAction("medical.triage.file", messages(t), { id: requestId, action: "medical.triage.file", db: supabase }, async () => {
    if (!can(await loadPermissions(), "medical.triage")) return { ok: false, error: t.common.notAllowed };
    const type = input.docType;
    if (!(type in TYPES)) return { ok: false, error: s.errors.chooseType };
    const bill = type === "vet_bill";
    // Only a vet bill may be about no one animal (a bulk invoice): the other three are records OF an animal.
    const about = bill && input.notAboutOneAnimal ? "" : input.residentId;
    if (!bill && !UUID.test(about)) return { ok: false, error: s.errors.chooseResident };
    if (bill && !input.notAboutOneAnimal && !UUID.test(about)) return { ok: false, error: s.errors.chooseResidentOrNone };
    if (!bill) {
      if (!isIsoDate(input.date)) return { ok: false, error: s.errors.date };
      if (isFutureDate(input.date, new Date())) return { ok: false, error: s.errors.dateInFuture };
    }
    if ((type === "blood_test" || type === "procedure_result") && !UUID.test(input.typeId)) return { ok: false, error: s.errors.kind };
    if (type === "vet_report" && !UUID.test(input.visit) && !(input.visit === "new" && UUID.test(input.clinicId) && /^\d{2}:\d{2}$/.test(input.time)))
      return { ok: false, error: s.errors.visit };

    const { data: items } = await supabase
      .from("medical_inbox")
      .select("id, drive_file_id, file_name, email_from, email_subject, email_message_id, received_at, fields")
      .eq("id", id)
      .is("filed_at", null)
      .is("set_aside_at", null)
      .returns<Item[]>();
    const item = items?.[0];
    if (!item) return { ok: false, error: s.gone };

    const resident = about
      ? (await supabase.from("residents").select("id, name, resident_code, drive_folder_id").eq("id", about).returns<Resident[]>()).data?.[0]
      : null;
    if (about && !resident) return { ok: false, error: s.errors.chooseResident };

    // Claim the row first: two presses (or two people) cannot both file it.
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const now = new Date().toISOString();
    const typed = Object.fromEntries(
      Object.entries({ date: bill ? "" : input.date, typeId: bill ? "" : input.typeId, notes: input.notes }).filter(([, v]) => v),
    );
    const { error: claimError, count } = await supabase
      .from("medical_inbox")
      .update(
        {
          doc_type: type,
          resident_id: resident?.id ?? null,
          not_about_one_animal: !resident,
          triaged_by: user?.id ?? null,
          triaged_at: now,
          fields: { ...item.fields, ...typed },
          field_origin: Object.fromEntries([...Object.keys(typed), "docType", "resident"].map((k) => [k, "typed"])),
          filed_at: now,
          filed_to_type: TYPES[type],
        },
        { count: "exact" },
      )
      .eq("id", id)
      .is("filed_at", null)
      .is("set_aside_at", null);
    if (claimError) return databaseFailure("medical.triage.claim", claimError, t.common);
    if (!count) return { ok: false, error: s.gone };
    const release = () => supabase.from("medical_inbox").update({ filed_at: null, filed_to_type: null }).eq("id", id);

    let made: Made;
    try {
      made = await fileInto(supabase, t, type, item, resident ?? null, input, user?.id ?? null);
    } catch (err) {
      console.error(`medical-triage: ${(err as Error).message}`);
      made = { error: s.errors.failed };
    }
    if ("error" in made) {
      await release();
      return { ok: false, error: made.error };
    }
    await supabase.from("medical_inbox").update({ filed_to_id: made.id }).eq("id", id);
    revalidatePath("/medical/triage");
    if (resident) revalidatePath(`/residents/${resident.id}`);
    return { ok: true };
  });
}

async function fileInto(
  supabase: Db,
  t: Dictionary,
  type: DocType,
  item: Item,
  resident: Resident | null,
  input: TriageInput,
  userId: string | null,
): Promise<Made> {
  const s = t.medicalTriage;
  const fileName = item.file_name ?? "document";
  const failed = (key: string, error: Parameters<typeof dbRefusal>[1] | null): Made => ({ error: error ? dbRefusal(key, error, t).error : s.errors.failed });

  // Filed now, so named now: the recorded name and the Drive name are the same one.
  let filedName = fileName;
  const attach = async (ownerType: string, ownerId: string, date: string, label: string, extra: Record<string, string> = {}): Promise<Made> => {
    filedName = uploadFileName({ type: label, originalName: fileName, date });
    const { data, error } = await supabase.rpc("record_attachment", {
      p_owner_type: ownerType,
      p_owner_id: ownerId,
      p_drive_file_id: item.drive_file_id,
      p_file_name: filedName,
      p_date_taken: date,
      ...extra,
    });
    const row = (data as { attachment: { id: string } }[] | null)?.[0];
    if (error || !row) return failed("medical.triage.attach", error);
    return { id: row.attachment.id };
  };
  // The file keeps its id when it moves, so a failed move costs only its place in the folder tree.
  const move = async (folder: () => Promise<string>) => {
    try {
      const drive = getDriveClient();
      const to = await folder();
      const from = (await drive.getFile(item.drive_file_id, "parents")) as { parents?: string[] };
      await drive.moveFile({ fileId: item.drive_file_id, addParents: to, removeParents: from.parents?.join(","), name: filedName });
    } catch (err) {
      console.warn(`medical-triage: file not moved: ${(err as Error).message}`);
    }
  };
  const keepFolder = async (r: { residentFolderId: string; uploadFolderId: string; isNewResidentFolder: boolean }) => {
    if (r.isNewResidentFolder) await supabase.from("residents").update({ drive_folder_id: r.residentFolderId }).eq("id", resident!.id);
    return r.uploadFolderId;
  };

  if (type === "vet_bill") {
    const { data, error } = await supabase
      .from("bills_inbox")
      .insert({
        source: "email",
        email_from: item.email_from,
        email_subject: item.email_subject,
        email_received_at: item.received_at,
        email_message_id: item.email_message_id,
        note: input.notes.trim().slice(0, 500) || (resident ? `${resident.name} (${resident.resident_code})` : null),
      })
      .select("id")
      .single();
    if (error?.code === "23505") return { error: s.errors.alreadyInBills };
    if (error || !data) return failed("medical.triage.bill", error);
    const date = postedBillDate(null, null, todayIso())!;
    const added = await attach("bill_inbox", data.id, billAttachmentDate(date) ?? todayIso(), "Bill");
    if ("error" in added) {
      await supabase.from("bills_inbox").delete().eq("id", data.id);
      return added;
    }
    await move(() => ensureBillsFolder(getDriveClient(), billFolderPath(date)));
    return { id: data.id };
  }

  if (!resident) return { error: s.errors.chooseResident };
  const visitId = UUID.test(input.visit) ? input.visit : null;

  if (type === "blood_test" || type === "procedure_result") {
    const blood = type === "blood_test";
    const table = blood ? "blood_tests" : "procedures";
    const notes = input.notes.trim() || null;
    const { data, error } = await supabase
      .from(table)
      .insert({
        resident_id: resident.id,
        clinic_visit_id: visitId,
        date: input.date,
        ...(blood ? { blood_test_type_id: input.typeId, results: notes } : { procedure_type_id: input.typeId, notes }),
      })
      .select("id")
      .single();
    if (error || !data) return failed("medical.triage.record", error);
    const { data: types } = await supabase.from(blood ? "blood_test_types" : "procedure_types").select("name").eq("id", input.typeId).returns<{ name: string }[]>();
    const typeName = types?.[0]?.name ?? (blood ? "Blood test" : "Procedure");
    const added = await attach(blood ? "blood_test" : "procedure", data.id, input.date, typeName, blood ? {} : { p_sub_folder: medicalSubFolder(input.date) });
    if ("error" in added) return added;
    await move(async () => keepFolder(await ensureResidentMedicalFolder(getDriveClient(), resident, input.date)));
    return { id: data.id };
  }

  // A vet report: the shared module decides between attaching, creating, a copy already there, or asking.
  const marker = hashMarker(String(item.fields.sha256 ?? item.id.replace(/-/g, "")));
  const { data: all } = await supabase.from("clinic_visits").select("id").eq("resident_id", resident.id).returns<{ id: string }[]>();
  const { data: copies } = await supabase
    .from("attachments")
    .select("id, owner_id")
    .eq("owner_type", "clinic_visit")
    .eq("purpose", "report")
    .in("owner_id", (all ?? []).map((v) => v.id))
    .like("caption", `%${marker}%`)
    .limit(1)
    .returns<{ id: string; owner_id: string }[]>();
  const existing = (await visitsBetween(supabase, resident.id, input.date, input.date)).map((v) => ({ id: v.id, clinic: v.clinics?.name ?? null, at: localTime(v.appointment_date) }));
  const decision = decideVisit({
    existing,
    already: copies?.[0] ? { visit_id: copies[0].owner_id, attachment_id: copies[0].id } : null,
    visit: visitId ? { id: visitId } : { create: { clinic: input.clinicId, at: `${input.date}T${input.time}` } },
  });
  if (decision.action === "skip") return { error: s.errors.alreadyAttached };
  if (decision.action === "ask") return { error: s.errors.visit };

  let target: string | undefined = decision.visitId;
  if (decision.action === "create") {
    const { data, error } = await supabase
      .from("clinic_visits")
      .insert({
        resident_id: resident.id,
        clinic_id: input.clinicId,
        appointment_date: `${input.date}T${input.time}:00${SHELTER_OFFSET}`,
        reason: "Vet visit",
        notes: `Added by the medical email queue from the document "${fileName}".`,
        status: "completed",
        created_by: userId,
      })
      .select("id")
      .single();
    if (error || !data) return failed("medical.triage.visit", error);
    target = data.id;
  }
  const added = await attach("clinic_visit", target!, input.date, "Doctor report", { p_sub_folder: "Medical", p_purpose: "report" });
  if ("error" in added) return added;
  const note = input.notes.trim().slice(0, 500);
  await supabase.from("attachments").update({ caption: `${note ? `${note} ` : ""}${marker}` }).eq("id", added.id);
  await move(async () => keepFolder(await ensureResidentPhotosFolder(getDriveClient(), resident, "Medical", input.date)));
  return { id: added.id };
}
