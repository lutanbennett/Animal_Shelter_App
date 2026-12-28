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

export async function resolveDriveCredentials(forShelter?: string): Promise<DriveCredentials> {
  let shelterId: string | null;
  try {
    // A named shelter is for a file belonging to another of the login's shelters (the vet's list, #vtmod t5); the caller has
    // already asked the database whether this login may see the file there.
    shelterId = forShelter ?? (await actingShelterId());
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

/** For the upload controls (#emhld t6): when the disconnection was first seen, null if not yet. Undefined when the read failed. */
export async function disconnectedSince(shelterId: string): Promise<string | null | undefined> {
  const { data, error } = await createAdminClient({ shelterId }).from("drive_holding").select("disconnected_since").eq("shelter_id", shelterId).maybeSingle();
  return error ? undefined : ((data?.disconnected_since as string | null | undefined) ?? null);
}

/** For #upbtn's upload controls: has this shelter never connected storage? No secret column is read. Null when the read failed. */
export async function hasNeverConnected(shelterId: string): Promise<boolean | null> {
  const db = createAdminClient({ shelterId });
  const [row, shelter] = await Promise.all([
    db.from("shelter_drive_credentials").select("staged").eq("shelter_id", shelterId).maybeSingle(),
    db.from("shelters").select("uses_environment_google").eq("id", shelterId).maybeSingle(),
  ]);
  if (row.error || shelter.error) return null;
  return neverConnected(row.data as Pick<DriveCredentialRow, "staged"> | null, shelter.data?.uses_environment_google as boolean | undefined);
}
