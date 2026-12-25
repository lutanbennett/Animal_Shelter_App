import type { SupabaseClient } from "@supabase/supabase-js";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { dbRefusal } from "@/lib/db-refusal";
import { isMedicalFolder } from "@/lib/google/drive-client";

/**
 * Makes one of a resident's photos their profile photo — the one way the
 * app does it (the hub's photo viewer and both edit forms). The profile
 * photo is what /adopt, the home page cards, recent adoptions, /r/<code>
 * and link previews show, so a photo filed under Medical is refused here
 * with a sentence: Medical photos never appear on the website (0101 took
 * them out of the gallery; docs/decisions.md, 2026-09-27, "A Medical photo
 * cannot be chosen as the profile photo").
 *
 * This blocks choosing one. It does not stop record_attachment making a
 * resident's first upload their profile photo whatever its folder, nor
 * delete_resident_photo falling back to the oldest — those are in the
 * database, and the public views' fallback is the follow-up that covers
 * them.
 */
export async function setResidentProfilePhoto(
  supabase: SupabaseClient,
  t: Dictionary,
  residentId: string,
  driveFileId: string,
): Promise<{ error: string } | undefined> {
  const { data: rows, error: readError } = await supabase
    .from("attachments")
    .select("sub_folder, approved_at")
    .eq("owner_type", "resident")
    .eq("owner_id", residentId)
    .eq("drive_file_id", driveFileId)
    .returns<{ sub_folder: string | null; approved_at: string | null }[]>();
  // With no rows read, both refusals below would be skipped and the photo accepted (CR-30).
  if (readError) return { error: dbRefusal("photos.profilePhotoRead", readError, t).error };
  if (rows?.some((row) => isMedicalFolder(row.sub_folder))) {
    return { error: t.photos.errors.medicalProfile };
  }

  // A photo still waiting for Management's approval (0217) is not on the website, so it cannot be the profile
  // photo. The database does not stop this; refusing it is the app's job (docs/decisions/2026-10-17-photo-approval-schema.md).
  if (rows?.some((row) => row.approved_at === null)) {
    return { error: t.photos.waitingProfile };
  }

  // The RPC keeps its own checks: the role, and that the file is one of
  // this resident's photos (0013).
  const { error } = await supabase.rpc("set_resident_profile_photo", {
    p_resident_id: residentId,
    p_drive_file_id: driveFileId,
  });
  if (error) return { error: dbRefusal("photos.setProfilePhoto", error, t).error };
}
