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
// The agreed top level (Lutan, 2026-12-10, #drtre): Residents, Projects, Finances, Admin, Website,
// plus Temp for the two staging folders.
export const WEBSITE_FOLDER = "Website";
export const FINANCES_FOLDER = "Finances";
export const ADMIN_FOLDER = "Admin";
export const TEMP_FOLDER = "Temp";

// Paths from the shelter's root, walked a segment at a time by findOrCreateFolderPath.
/** Finances/Bills/<yyyy>/<yyyy-mm> (the date part comes from billFolderPath()). */
export const BILLS_PATH = [FINANCES_FOLDER, "Bills"] as const;
/** Finances/Foundation papers: asked for by the accountant. */
export const FOUNDATION_PAPERS_PATH = [FINANCES_FOLDER, "Foundation papers"] as const;
/** Projects/Events/<year>/<date title>: an event is a project (it has a start and a finish). */
export const EVENTS_PATH = [PROJECTS_FOLDER, "Events"] as const;
/** Projects/Origins/<origin name>: the photos and videos of where a group of animals came from (0609, #ostry). */
export const ORIGINS_PATH = [PROJECTS_FOLDER, "Origins"] as const;
/** Projects/Community Outreach/<yyyy-mm>. "Community Outreach" is a seeded project category (0034) and keeps its name. */
export const OUTREACH_PATH = [PROJECTS_FOLDER, "Community Outreach"] as const;
export const WEBSITE_UPDATES_PATH = [WEBSITE_FOLDER, "Updates"] as const;
export const MEMES_PATH = [WEBSITE_FOLDER, "Memes"] as const;
export const REELS_PATH = [WEBSITE_FOLDER, "Reels"] as const;
/** What video_uploads.sub_folder records for a reel: the last folder of REELS_PATH. */
export const REELS_SUB_FOLDER = "Reels";
export const MERCH_PATH = [WEBSITE_FOLDER, "Merch"] as const;
/** Temp/ says "this empties itself, do not curate it". */
export const UPLOADS_PATH = [TEMP_FOLDER, "Uploads"] as const;
export const UNSORTED_PHOTOS_PATH = [TEMP_FOLDER, "Unsorted"] as const;
/** Admin/Labels: medication label photos. */
export const MEDICATION_LABELS_PATH = [ADMIN_FOLDER, "Labels"] as const;

// Below Residents/.
/** Staff browse this by hand in Drive. */
export const DECEASED_ARCHIVE_FOLDER = "Deceased";
export const RESIDENT_PHOTOS_FOLDER = "Photos";
/** <resident>/Medical/<yyyy>/<MMDD>/: blood tests and procedures together, keyed on the day (#drtre t12). */
export const MEDICAL_FOLDER = "Medical";
// The two older branches: nothing writes to them now; the deceased archive still points older files at them.
export const BLOOD_TESTS_FOLDER = "Blood Tests";
export const PROCEDURES_FOLDER = "Procedures";
export const ADOPTION_UPDATES_FOLDER = "Adoption updates";

// Other sub-folders.
/** "Shelter Projects" must equal the seeded project category row (0034). */
export const MAINTENANCE_PATH = [PROJECTS_FOLDER, "Shelter Projects", "Enclosure Maintenance"] as const;
export const ZONE_WIDE_FOLDER = "Zone-wide";
export const SHELTER_FRIENDS_FOLDER = "Shelter Friends";
export const NO_PLACE_FOLDER = "No place given";
/** Finances/Donations/<year>: the Receipts level is gone (Lutan, 2026-12-10); the year still appends itself. */
export const RECEIPTS_PATH = [FINANCES_FOLDER, "Donations"] as const;

// The PLATFORM's own folder, never a shelter's (#pdsit, #icnlf).
export const PRODUCT_SITE_FOLDER = "Product site";
export const HOME_ICONS_FOLDER = "Home screen icons";
