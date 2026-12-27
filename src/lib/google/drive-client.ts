/**
 * Pure, dependency-free helpers safe to import from client components.
 * Kept separate from drive.ts, which pulls in `googleapis`/`stream` and
 * must stay server-only.
 */

import { MEDICAL_FOLDER } from "./drive-folders";
import { can, type Permissions } from "@/lib/permissions/can";

/**
 * URL for displaying a Drive-backed photo — routes through this app's own
 * image proxy (src/app/api/photos/[fileId]/route.ts) rather than hitting
 * Drive's public "anyone with the link" endpoint directly from the browser.
 * See docs/decisions.md for why: that endpoint has an undocumented,
 * per-file abuse-throttling quota that a handful of pageviews in quick
 * succession can trip, taking the photo offline for everyone for ~24h.
 */
export function driveImageUrl(fileId: string, width?: PhotoWidth): string {
  return width ? `/api/photos/${fileId}?w=${width}` : `/api/photos/${fileId}`;
}

/**
 * The small copy of a picture already held as a URL, for a tile whose link opens the original. Only a plain
 * photo-route URL is changed; anything else (a file waiting for Drive, a local preview) is returned as it is.
 */
export function smallPhotoUrl(url: string, width: PhotoWidth): string {
  return /^\/api\/photos\/[^/?]+$/.test(url) ? `${url}?w=${width}` : url;
}

/**
 * The only widths the photo route will resize to, so the caches can't be
 * flooded with sizes: thumbnails (160), cards (400), a phone's large view
 * (800) and the laptop's or a share picture (1200). Anything else is
 * refused. Drive scales the longer side to this many pixels. A small picture asks for a
 * width (#phfst t1); a full-size view, a download, a logo and a QR code stay on the original. 400/800/1200 are the
 * three a PublicPhoto offers in its srcset (src/components/PublicPhoto.tsx):
 * 800 was added by the SEO audit of 2026-10-14, because a phone at 2× needs
 * about 750 px for a full-width photo and was being sent 1200.
 */
export const PHOTO_WIDTHS = [160, 400, 800, 1200] as const;
export type PhotoWidth = (typeof PHOTO_WIDTHS)[number];

/**
 * Link to a staff document (a filed donation receipt, a deceased resident's summary PDF or offline index)
 * through the app's own route (src/app/api/documents/[fileId]/route.ts), which checks the caller on every
 * request and serves the Pi's mirror copy when there is one. Open it in a new tab.
 */
export function driveDocumentUrl(fileId: string): string {
  return `/api/documents/${encodeURIComponent(fileId)}`;
}


/**
 * The folders a resident photo can be filed under — mirrors the legacy
 * Drive convention (Residents/<Name> (<ID>)/Photos/<Category>/<YYMM>/...).
 * Single source of truth, shared by the upload form and the upload route's
 * server-side validation.
 */
export const PHOTO_CATEGORIES = ["Shelter", "Medical", "Foster", "Adoption"] as const;
export type PhotoCategory = (typeof PHOTO_CATEGORIES)[number];

/**
 * The folders this person may file a resident photo under. Filing anywhere
 * but Medical is what publishes a photo (parity finding A5), so a person who
 * holds photos.resident_add and not photos.resident_publish — a doctor adds
 * clinical photos and nothing else (backlog, Pass 1 Vet, 2026-09-27) — files
 * to Medical only. The form shows no picker when there is one choice, and the
 * upload route refuses anything else.
 */
export function photoCategoriesFor(perms: Permissions | null | undefined): readonly PhotoCategory[] {
  // Medical is its own activity (photos.medical_add, 0278), the one the database asks, a publisher included.
  const medical = can(perms, "photos.medical_add");
  if (can(perms, "photos.resident_publish")) return medical ? PHOTO_CATEGORIES : PHOTO_CATEGORIES.filter((c) => c !== "Medical");
  // photos.shelter_add (0217) is Shelter and nowhere else, and only for a login that may not publish: the rule
  // belongs to the activity, never to the page. A login holding shelter_add and medical_add has both of those two.
  if (can(perms, "photos.shelter_add")) return medical ? ["Shelter", "Medical"] : ["Shelter"];
  // A login with neither is offered nothing: the final fallback is empty, never Medical.
  return medical ? ["Medical"] : [];
}

/**
 * Whether a photo's `attachments.sub_folder` is the Medical folder — the
 * same test as public_resident_photos (0101): case and surrounding spaces
 * ignored, a null folder is not Medical. A Medical photo never appears on
 * the website, so it cannot be chosen as the profile photo.
 */
export function isMedicalFolder(subFolder: string | null | undefined): boolean {
  return (subFolder ?? "").trim().toLowerCase() === "medical";
}

/** "2026-09-15" -> "2609", the <YYMM> Drive folder segment. */
export function dateToYymm(isoDate: string): string {
  const [year, month] = isoDate.split("-");
  return `${year.slice(2)}${month}`;
}

/**
 * "2026-09-15" -> "20260915", the <YYYYMMDD> Drive folder segment used
 * under Blood Tests — the requirements doc's preserved legacy convention is
 * Residents/<Name> (<ID>)/Blood Tests/<YYYYMMDD>/..., a full date per
 * folder (one date can hold several files from the same draw) rather than
 * Photos' <YYMM>-per-month grouping.
 */
export function dateToYyyymmdd(isoDate: string): string {
  return isoDate.replaceAll("-", "");
}

/** Where a resident's video plays from: the ranged stream route (src/app/api/videos/[fileId]/route.ts). */
export function videoUrl(fileId: string): string {
  return `/api/videos/${fileId}`;
}

/** "2026-12-16" -> "Medical/2026/1216", a resident's clinical folder for that day; also what a procedure file records as its sub_folder. */
export function medicalSubFolder(isoDate: string): string {
  return `${MEDICAL_FOLDER}/${isoDate.slice(0, 4)}/${isoDate.slice(5, 7)}${isoDate.slice(8, 10)}`;
}
