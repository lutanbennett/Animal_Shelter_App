import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { decideCredentials, fromEnv, neverConnected, type DriveCredentials, type DriveCredentialRow } from "./shelter-drive-decide";
export { credentialsFromRow, decideCredentials, type DriveCredentials, type DriveCredentialRow } from "./shelter-drive-decide";

/**
 * Which Google account the shelter being served uploads to (Part 9 of #ykefa, #o2iyh; table: 0404).
 *
 * The one place every Drive call gets its credentials from. Rule, decided in
 * docs/decisions/2026-11-17-per-shelter-drive-credentials.md:
 *   - a shelter with a complete row uses it (secrets decrypted with DRIVE_CREDENTIALS_KEY);
 *   - no request scope (a cron job, a script) uses the environment variables, as before;
 *   - the shelter flagged uses_environment_google with no row uses the environment variables, so Lanna is unchanged;
 *   - ANY OTHER shelter with no row REFUSES. It never borrows Lanna's Google account, because that would put its
 *     photos in someone else's Drive.
 * Not a permission: nothing here grants access to anyone; it picks which account the server acts as.
 */

export async function resolveDriveCredentials(): Promise<DriveCredentials> {
  let shelterId: string | null;
  try {
    shelterId = await actingShelterId();
  } catch {
    return fromEnv(); // no request scope
  }
  if (!shelterId) return fromEnv();

  const db = createAdminClient({ shelterId });
  const { data: row } = await db
    .from("shelter_drive_credentials")
    .select("shelter_id, oauth_client_id, oauth_client_secret_enc, refresh_token_enc, staged")
    .eq("shelter_id", shelterId)
    .maybeSingle();
  // A staged row (#rqv5c) is read as no row, so the shelter's flag is needed even when a row exists: the fallback shelter stays on the environment.
  if (row && !(row as DriveCredentialRow).staged) return decideCredentials(row as DriveCredentialRow, null);

  const { data: shelter } = await db.from("shelters").select("uses_environment_google").eq("id", shelterId).maybeSingle();
  return decideCredentials((row as DriveCredentialRow | null) ?? null, shelter?.uses_environment_google as boolean | undefined);
}

/**
 * Is photo storage usable for the shelter being served (#upbtn)? Resolved once per request, for the upload controls; it only
 * reports a precondition and grants nothing, and every upload still goes through resolveDriveCredentials(). False only when the
 * shelter is KNOWN never to have connected: no shelter or a failed read answers true, so a passing fault does not grey out the app.
 */
export const photoStorageUsable = cache(async (): Promise<boolean> => {
  const shelterId = await actingShelterId();
  if (!shelterId) return true;
  const db = createAdminClient({ shelterId });
  const [row, shelter] = await Promise.all([
    db.from("shelter_drive_credentials").select("staged").eq("shelter_id", shelterId).maybeSingle(),
    db.from("shelters").select("uses_environment_google").eq("id", shelterId).maybeSingle(),
  ]);
  if (row.error || shelter.error) return true;
  return !neverConnected(row.data as Pick<DriveCredentialRow, "staged"> | null, shelter.data?.uses_environment_google as boolean | undefined);
});
