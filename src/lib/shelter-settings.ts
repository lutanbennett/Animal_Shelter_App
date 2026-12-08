import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { chooseMailLogo } from "@/lib/mail-logo";
import { publicSiteStateFor } from "@/lib/public-site";
import { decideRootFolder } from "@/lib/google/shelter-drive-decide";
import { DEFAULT_SHELTER_NAMES, PRODUCT_NAMES, namesFromRow, type ShelterNames } from "@/lib/shelter-names-default";

/**
 * The Drive folder the shelter being served keeps its files under (shelters.drive_root_folder_id, 0397).
 * Falls back to GOOGLE_DRIVE_ROOT_FOLDER_ID when there is no request (a cron job, a script), or when the shelter is the
 * fallback shelter (shelters.uses_environment_google) with no value yet, so Lanna behaves exactly as before. Any other shelter with no
 * folder gets null: it never reads Lanna's.
 * Returns null only when neither is set; callers keep their own "not configured" message.
 */
export async function driveRootFolderId(): Promise<string | null> {
  const fallback = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID || null;
  let shelterId: string | null = null;
  try {
    shelterId = await actingShelterId();
  } catch {
    return fallback; // no request scope
  }
  if (!shelterId) return fallback;
  const { data } = await createAdminClient({ shelterId }).from("shelters").select("uses_environment_google, drive_root_folder_id").eq("id", shelterId).maybeSingle();
  return decideRootFolder(data?.drive_root_folder_id as string | null | undefined, data?.uses_environment_google as boolean | null | undefined, fallback);
}

/**
 * The key (shelters.key) of the shelter being served, or null with no request or no shelter. shelters is a table no
 * login can read (0382), so a signed-in client always got null here; #sccs7 found System status asking it that way.
 */
export async function actingShelterKey(): Promise<string | null> {
  let shelterId: string | null = null;
  try {
    shelterId = await actingShelterId();
  } catch {
    return null; // no request scope
  }
  if (!shelterId) return null;
  const { data } = await createAdminClient({ shelterId }).from("shelters").select("key").eq("id", shelterId).maybeSingle();
  return (data?.key as string | undefined) ?? null;
}

/**
 * The names the shelter being served goes by (shelters.display_name and short_name, 0400). Falls back per field to
 * PRODUCT_NAMES, so an unpopulated shelter never reads as a customer; only a call with no request scope answers DEFAULT_SHELTER_NAMES. A request that
 * names NO shelter (the product host) answers PRODUCT_NAMES, never a customer's name.
 *
 * FOR A PAGE OR A SERVER ACTION ONLY: it reads the shelter from the request. The Worker's cron calls the app with no
 * x-shelter-id, so on a cron path this silently returns the fallback shelter's names. There, call
 * shelterNamesOf(shelterId) with the shelter the job is working on (#g5z6q,
 * docs/decisions/2026-11-30-cron-wording-names-its-own-shelter.md).
 */
export async function shelterNames(): Promise<ShelterNames> {
  let shelterId: string | null = null;
  try {
    shelterId = await actingShelterId();
  } catch {
    return DEFAULT_SHELTER_NAMES;
  }
  // A request naming no shelter is the product's own (the platform host), never a customer's (#cjlgn).
  if (!shelterId) return PRODUCT_NAMES;
  return shelterNamesOf(shelterId);
}

/**
 * The names a NAMED shelter goes by: the form for a cron job, or anything else that already knows which shelter it is
 * working on (the same shape as adminEmailsOf(shelterId), #1949). Never reads the request. Per-field fallback as above.
 */
export async function shelterNamesOf(shelterId: string): Promise<ShelterNames> {
  const { data } = await createAdminClient({ shelterId }).from("shelters").select("display_name, short_name").eq("id", shelterId).maybeSingle();
  return namesFromRow(data as { display_name?: string | null; short_name?: string | null } | null);
}

/**
 * The picture a NAMED shelter's mail carries (#mlogo): its own logo when a mail client can fetch it, else `fallbackUrl`
 * (the product mark). The rule is chooseMailLogo(). Every read is keyed by the shelter or by the host, never "the first row".
 */
export async function shelterMailLogoUrl(shelterId: string | null | undefined, fallbackUrl: string | undefined, preferredHost?: string | null): Promise<string | undefined> {
  const db = () => createAdminClient({ shelterId });
  return chooseMailLogo(
    shelterId,
    {
      async logoFileId(id) {
        const { data } = await db().from("site_content").select("logo_drive_file_id").eq("shelter_id", id).maybeSingle();
        return (data?.logo_drive_file_id as string | null | undefined) ?? null;
      },
      async hosts(id) {
        const { data } = await db()
          .from("shelter_hosts")
          .select("host")
          .eq("shelter_id", id)
          .order("is_primary", { ascending: false })
          .order("attach_to_worker", { ascending: false })
          .order("created_at");
        return (data ?? []).map((r) => r.host as string);
      },
      async resolve(host) {
        const { data } = await db().rpc("resolve_shelter_site", { p_host: host });
        const row = data as { id?: string | null; site?: string | null } | null;
        return { id: row?.id ?? null, open: publicSiteStateFor(row?.site) === "open" };
      },
    },
    fallbackUrl,
    preferredHost,
  );
}
