/**
 * Every FIXED folder name the app writes into Drive, in one place (#drtre).
 * The convention, and which of these is safe to rename, is
 * docs/drive-folder-convention.md.
 *
 * CHANGING A VALUE HERE DOES NOT RENAME ANYTHING IN DRIVE. Folders are found
 * by name (findOrCreateFolder), so a changed value makes the app create a new,
 * empty folder beside the old one. A rename needs the Drive move as well.
 *
 * Segments made from data (a resident, a month, a zone, an event title) are not
 * here: they stay computed where they are used.
 *
 * Plain constants with no imports, so a script can import this file directly.
 * scripts/check-drive-folder-names.mjs refuses a folder name written elsewhere.
 */

// Top level, under the shelter's Drive root.
export const RESIDENTS_FOLDER = "Residents";
export const PROJECTS_FOLDER = "Projects";
export const WEBSITE_FOLDER = "Website";
export const WEBSITE_UPDATES_FOLDER = "Website updates";
export const BILLS_FOLDER = "Bills";
export const EVENTS_FOLDER = "Events";
export const UPLOADS_FOLDER = "Uploads";
export const MEDICATIONS_FOLDER = "Medications";
export const MEMES_FOLDER = "Memes";
export const REELS_FOLDER = "Reels";
export const MERCH_FOLDER = "Merch";
export const OUTREACH_FOLDER = "Outreach visits";
export const UNSORTED_PHOTOS_FOLDER = "Unsorted";
export const FOUNDATION_PAPERS_FOLDER = "Foundation papers";

// Below Residents/.
/** Staff browse this by hand in Drive. */
export const DECEASED_ARCHIVE_FOLDER = "Deceased";
export const RESIDENT_PHOTOS_FOLDER = "Photos";
export const BLOOD_TESTS_FOLDER = "Blood Tests";
export const PROCEDURES_FOLDER = "Procedures";
export const ADOPTION_UPDATES_FOLDER = "Adoption updates";

// Other sub-folders.
/** "Shelter Projects" must equal the seeded project category row (0034). */
export const MAINTENANCE_PATH = [PROJECTS_FOLDER, "Shelter Projects", "Enclosure Maintenance"] as const;
export const ZONE_WIDE_FOLDER = "Zone-wide";
export const MEDICATION_LABELS_FOLDER = "Labels";
export const SHELTER_FRIENDS_FOLDER = "Shelter Friends";
export const NO_PLACE_FOLDER = "No place given";
export const RECEIPTS_PATH = ["Admin", "Donations", "Receipts"] as const;

// The PLATFORM's own folder, never a shelter's (#pdsit, #icnlf).
export const PRODUCT_SITE_FOLDER = "Product site";
export const HOME_ICONS_FOLDER = "Home screen icons";
