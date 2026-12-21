import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The staff side of the anonymous website update form (#adupd, 0482): what is waiting to be vetted, read through the
 * ordinary signed-in client so the card test in the table's own select policy is what decides, not this file.
 */

/** One photo sent with a submission, still in its staging folder. */
export type SubmissionFile = {
  id: string;
  driveFileId: string;
  fileName: string;
  /** What the server's own byte check recorded; a video plays in the review screen rather than drawing as a picture. */
  mimeType: string;
  /** Set once it became a resident photo; such a row is only ever seen on an already-attached submission. */
  attachmentId: string | null;
};

/** One submission waiting for a person. */
export type WaitingSubmission = {
  id: string;
  createdAt: string;
  /** Which animal the visitor says it is about. Their words. */
  about: string;
  note: string;
  senderName: string | null;
  senderEmail: string | null;
  /** The live contact their email matched, with its name, or null. */
  matchedContact: { id: string; name: string } | null;
  /** True when an email was given and matched nobody: a person must read it carefully before attaching it. */
  quarantined: boolean;
  /** The animal whose own public page they pressed it on, when they did. A hint, never a decision. */
  fromResident: { id: string; name: string; code: string | null } | null;
  files: SubmissionFile[];
};

type SubmissionRow = {
  id: string;
  created_at: string;
  about: string;
  note: string | null;
  sender_name: string | null;
  sender_email: string | null;
  matched_contact_id: string | null;
  from_resident_id: string | null;
  state: string;
};

/** Oldest first, so the message that has waited longest is on top. */
export async function loadWaitingSubmissions(supabase: SupabaseClient): Promise<WaitingSubmission[]> {
  const { data, error } = await supabase
    .from("adoption_update_submissions")
    .select("id, created_at, about, note, sender_name, sender_email, matched_contact_id, from_resident_id, state")
    .in("state", ["new", "quarantined"])
    .order("created_at", { ascending: true })
    .returns<SubmissionRow[]>();
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  if (rows.length === 0) return [];

  const contactIds = [...new Set(rows.map((r) => r.matched_contact_id).filter((x): x is string => !!x))];
  const residentIds = [...new Set(rows.map((r) => r.from_resident_id).filter((x): x is string => !!x))];
  const [{ data: files }, { data: contacts }, { data: residents }] = await Promise.all([
    supabase
      .from("adoption_update_submission_files")
      .select("id, submission_id, drive_file_id, file_name, mime_type, attachment_id")
      .in("submission_id", rows.map((r) => r.id))
      .order("uploaded_at", { ascending: true })
      .returns<{ id: string; submission_id: string; drive_file_id: string; file_name: string; mime_type: string; attachment_id: string | null }[]>(),
    // picker_contacts is the name list every staff login reads (0170); contacts itself is narrower.
    contactIds.length
      ? supabase.from("picker_contacts").select("id, name").in("id", contactIds).returns<{ id: string; name: string }[]>()
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    residentIds.length
      ? supabase.from("residents").select("id, name, resident_code").in("id", residentIds).returns<{ id: string; name: string; resident_code: string | null }[]>()
      : Promise.resolve({ data: [] as { id: string; name: string; resident_code: string | null }[] }),
  ]);

  return rows.map((r) => {
    const contact = r.matched_contact_id ? (contacts ?? []).find((c) => c.id === r.matched_contact_id) : undefined;
    const resident = r.from_resident_id ? (residents ?? []).find((x) => x.id === r.from_resident_id) : undefined;
    return {
      id: r.id,
      createdAt: r.created_at,
      about: r.about,
      note: r.note ?? "",
      senderName: r.sender_name,
      senderEmail: r.sender_email,
      // A matched contact whose name this login cannot read still shows as matched, without the name.
      matchedContact: r.matched_contact_id ? { id: r.matched_contact_id, name: contact?.name ?? "" } : null,
      quarantined: r.state === "quarantined",
      fromResident: resident ? { id: resident.id, name: resident.name, code: resident.resident_code } : null,
      files: (files ?? [])
        .filter((f) => f.submission_id === r.id)
        .map((f) => ({ id: f.id, driveFileId: f.drive_file_id, fileName: f.file_name, mimeType: f.mime_type, attachmentId: f.attachment_id })),
    };
  });
}

/** One animal the news could be about: every resident that has been adopted at some point, as 0097 leaves to the feature. */
export type AdoptedResident = { id: string; name: string; code: string | null };

export async function loadAdoptedResidents(supabase: SupabaseClient): Promise<AdoptedResident[]> {
  const { data: placements, error } = await supabase
    .from("placement_history")
    .select("resident_id")
    .eq("placement_type", "Adopt")
    .returns<{ resident_id: string }[]>();
  if (error) throw new Error(error.message);
  const ids = [...new Set((placements ?? []).map((p) => p.resident_id))];
  if (ids.length === 0) return [];
  const { data: residents, error: residentError } = await supabase
    .from("residents")
    .select("id, name, resident_code")
    .in("id", ids)
    .order("name", { ascending: true })
    .returns<{ id: string; name: string; resident_code: string | null }[]>();
  if (residentError) throw new Error(residentError.message);
  return (residents ?? []).map((r) => ({ id: r.id, name: r.name, code: r.resident_code }));
}
