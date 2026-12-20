import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Whether a file is public, visible to this caller only, or neither, in ONE database call (drive_file_access, 0592) where it used to be two
 * (is_public_drive_file, then can_see_drive_file). `error` is true when the answer is unknown; callers treat it as "no", as before.
 * Until 0592 is applied the function does not exist; then it asks the two old ones in turn, so the new code works against the old database.
 */
export type DriveAccess = { access: "public" | "internal" | "none"; error: boolean };

export async function driveFileAccess(supabase: SupabaseClient, fileId: string): Promise<DriveAccess> {
  const { data, error } = await supabase.rpc("drive_file_access", { p_drive_file_id: fileId });
  if (!error && (data === "public" || data === "internal" || data === "none")) return { access: data, error: false };
  const missing = error && (error.code === "PGRST202" || error.code === "42883");
  if (!missing) return { access: "none", error: true };
  const { data: isPublic, error: publicError } = await supabase.rpc("is_public_drive_file", { p_drive_file_id: fileId });
  if (publicError) return { access: "none", error: true };
  if (isPublic === true) return { access: "public", error: false };
  const { data: sees, error: seeError } = await supabase.rpc("can_see_drive_file", { p_drive_file_id: fileId });
  if (seeError) return { access: "none", error: true };
  return { access: sees === true ? "internal" : "none", error: false };
}
