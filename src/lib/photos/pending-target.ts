import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { findOrCreateFolder, findOrCreateFolderPath, type getDriveClient } from "@/lib/google/drive";
import { photoCategoriesFor, type PhotoCategory } from "@/lib/google/drive-client";
import { NO_PLACE_FOLDER, UNSORTED_PHOTOS_PATH } from "@/lib/google/drive-folders";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { can } from "@/lib/permissions/can";
import type { Permissions } from "@/lib/permissions/can";
import { isUuid } from "@/lib/tags/links";
import { enclosureNameFor, zoneNameFor } from "./pending";

/**
 * What a photo or video with no animal's name may be filed as, for the photo route and the two video routes alike.
 * The same two logins the database lets file one (can_file_pending_photo), and never a Medical-only login.
 */
export function mayFilePending(perms: Permissions | null): boolean {
  return (can(perms, "photos.shelter_add") || can(perms, "photos.resident_publish")) && photoCategoriesFor(perms).includes("Shelter");
}

export type PendingTarget = { enclosureId: string | null; zoneId: string | null; photoType: PhotoCategory; folderName: string };

/**
 * Absent or empty means the filer knows neither the animal nor the place (0332). The zone (0679) is read only when no enclosure
 * is given. The type is Shelter unless said, never Medical, and only a folder this login's cards offer (photoCategoriesFor).
 */
export async function readPendingTarget(
  supabase: SupabaseClient,
  perms: Permissions | null,
  t: Dictionary,
  raw: { enclosureId: unknown; zoneId: unknown; photoType: unknown },
): Promise<PendingTarget | { error: string; status: number }> {
  const badPlace = { error: t.addPhotos.errors.noEnclosure, status: 400 };
  const enclosureId = raw.enclosureId === null || raw.enclosureId === undefined || raw.enclosureId === "" ? null : raw.enclosureId;
  if (enclosureId !== null && (typeof enclosureId !== "string" || !isUuid(enclosureId))) return badPlace;
  const zone = enclosureId === null ? raw.zoneId : null;
  const zoneId = zone === null || zone === undefined || zone === "" ? null : zone;
  if (zoneId !== null && (typeof zoneId !== "string" || !isUuid(zoneId))) return badPlace;
  const photoType = (raw.photoType || "Shelter") as PhotoCategory;
  if (photoType === "Medical" || !photoCategoriesFor(perms).includes(photoType)) return { error: t.photos.errors.notAuthorized, status: 403 };

  let folderName: string = NO_PLACE_FOLDER;
  if (enclosureId !== null || zoneId !== null) {
    const name = enclosureId !== null ? await enclosureNameFor(supabase, enclosureId) : await zoneNameFor(supabase, zoneId as string);
    if (!name) return { ...badPlace, status: 404 };
    folderName = name;
  }
  return { enclosureId, zoneId, photoType, folderName };
}

/** Unsorted/<enclosure, zone or "No place given">. Slashes cannot appear in a Drive path segment. */
export async function ensurePendingFolder(drive: ReturnType<typeof getDriveClient>, rootId: string, folderName: string): Promise<string> {
  const holdingId = await findOrCreateFolderPath(drive, rootId, UNSORTED_PHOTOS_PATH);
  return findOrCreateFolder(drive, holdingId, folderName.trim().replace(/\//g, "-"));
}
