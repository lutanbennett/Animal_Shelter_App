import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { chooseMailLogo } from "@/lib/mail-logo";
import { publicSiteStateFor } from "@/lib/public-site";
import { locales, type Locale } from "@/lib/i18n/locales";
import { decideRootFolder } from "@/lib/google/shelter-drive-decide";
import { FALLBACK_REGION, regionFromRows, type ShelterRegion } from "@/lib/region";
import { DEFAULT_SHELTER_NAMES, PRODUCT_NAMES, namesFromRow, type ShelterNames } from "@/lib/shelter-names-default";

/**
 * THE one read of a shelter's own row, once per page render (React cache), for every helper that wants a column of it
 * (#sblog t2: the names, region, languages, Drive folder and sign-in buttons each asked for the same row). The whole row, so a
 * column a database does not have yet fails only its own reader, not all of them. Outside a render (a route handler, a
 * cron job) cache() does nothing and each call reads fresh. Server side only: callers hand on the columns they need.
 */
async function readShelterRow(shelterId: string) {
  return await createAdminClient({ shelterId }).from("shelters").select("*").eq("id", shelterId).maybeSingle();
}
export const shelterRow = cache(readShelterRow);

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
  const { data } = await shelterRow(shelterId);
  return decideRootFolder(data?.drive_root_folder_id as string | null | undefined, data?.uses_environment_google as boolean | null | undefined, fallback);
}

/** The same rule for a shelter row already in hand: a cron loop over shelters has no request to read one from. */
export function driveRootFolderIdOf(row: { drive_root_folder_id: string | null; uses_environment_google: boolean | null }): string | null {
  return decideRootFolder(row.drive_root_folder_id, row.uses_environment_google, process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID || null);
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
  const { data } = await shelterRow(shelterId);
  return (data?.key as string | undefined) ?? null;
}

/**
 * The region (country, tax, currency, zone) of the shelter being served, read ONCE per request (React cache) and handed down
 * by the layout and by getT(), so no figure and no sentence reads it again (#regst t2 and t3). It reads the shelter's own row
 * with the admin client, as shelterNames() does, so it answers for a signed-out visitor to the public site as well as for a login
 * (shelter_region() is for logins only and is not used here). THE COST: one indexed read of one row per request that renders a page,
 * and none for a request that never calls it. Any failure, no request scope or no shelter is the Thai values (FALLBACK_REGION),
 * which is what a Thai shelter has, so the worst a failed read does is show baht and VAT; it never throws.
 */
export const shelterRegionOfRequest = cache(async (): Promise<ShelterRegion> => {
  try {
    const shelterId = await actingShelterId();
    if (!shelterId) return FALLBACK_REGION;
    const { data, error } = await shelterRow(shelterId);
    if (error || !data) return FALLBACK_REGION;
    // 0607: a shelter points at a country; the country's row wins over the shelter's own old columns, exactly as shelter_region() does in SQL.
    // Without this the picker saved a country and every page kept showing the old columns (found driving an Australian shelter, #regst t12).
    const code = (data as { country_code?: string | null }).country_code;
    const { data: country } = code ? await createAdminClient({ shelterId }).from("countries").select("tax_name, tax_rate, currency_code, time_zone").eq("code", code).maybeSingle() : { data: null };
    return { ...regionFromRows(data, country), isFallback: false };
  } catch {
    return FALLBACK_REGION;
  }
});

/** Which languages the app and the public website each offer a button for (0658). */
export type ShelterLanguageLists = { app: Locale[]; website: Locale[] };
const EVERY_LANGUAGE: ShelterLanguageLists = { app: [...locales], website: [...locales] };

/**
 * The two lists of the shelter being served, read once per request with the admin client so a signed-out visitor gets them
 * too. No shelter (the product host), no request or a failed read offers every language, as before #lngav.
 */
export const shelterLanguagesOfRequest = cache(async (): Promise<ShelterLanguageLists> => {
  try {
    const shelterId = await actingShelterId();
    if (!shelterId) return EVERY_LANGUAGE;
    const { data, error } = await shelterRow(shelterId);
    if (error || !data) return EVERY_LANGUAGE;
    const known = (list: unknown) => locales.filter((l) => Array.isArray(list) && list.includes(l));
    return { app: known(data.app_languages), website: known(data.website_languages) };
  } catch {
    return EVERY_LANGUAGE;
  }
});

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
export const shelterNames = cache(async (): Promise<ShelterNames> => {
  let shelterId: string | null = null;
  try {
    shelterId = await actingShelterId();
  } catch {
    return DEFAULT_SHELTER_NAMES;
  }
  // A request naming no shelter is the product's own (the platform host), never a customer's (#cjlgn).
  if (!shelterId) return PRODUCT_NAMES;
  return shelterNamesOf(shelterId);
});

/**
 * The names a NAMED shelter goes by: the form for a cron job, or anything else that already knows which shelter it is
 * working on (the same shape as adminEmailsOf(shelterId), #1949). Never reads the request. Per-field fallback as above.
 */
export async function shelterNamesOf(shelterId: string): Promise<ShelterNames> {
  const { data } = await shelterRow(shelterId);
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
        const row = data as { id?: string | null } | null;
        return { id: row?.id ?? null };
      },
    },
    fallbackUrl,
    preferredHost,
  );
}
