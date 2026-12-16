// The rules behind scripts/remove-platform-copies.mjs and scripts/fix-buddhist-dates.mjs (#drtre t8, t9), kept free of network and
// database so they can be tested against fixtures.

// The shelter's top-level folders that hold platform files (docs/platform-files-registry.json).
import { HOME_ICONS_FOLDER, PRODUCT_SITE_FOLDER } from "../../src/lib/google/drive-folders.ts";

export const ICONS_FOLDER = HOME_ICONS_FOLDER;
export const PRODUCT_FOLDER = PRODUCT_SITE_FOLDER;

/**
 * Decide what happens to each file in the shelter's copy of the platform folders.
 *   shelterFiles: [{ id, path, folderPathIds }]  path is "Home screen icons/With name/x.png" or "Product site/y.jpeg"
 *   platformPaths: Set of the same paths, as found in the platform's own folder
 *   catalogue: Set of the icon paths sync-home-icons.mjs draws today
 *   referenced: Set of Drive ids any database row points at
 * Returns [{ file, remove: boolean, why }]. A referenced file, or a file under a referenced folder, is never removed.
 */
export function planRemovals(shelterFiles, platformPaths, catalogue, referenced) {
  return shelterFiles.map((file) => {
    const keep = (why) => ({ file, remove: false, why });
    const go = (why) => ({ file, remove: true, why });
    if (referenced.has(file.id) || (file.folderPathIds ?? []).some((id) => referenced.has(id))) {
      return keep("a database row points at it (or at its folder)");
    }
    const onPlatform = platformPaths.has(file.path);
    if (file.path.startsWith(`${ICONS_FOLDER}/`)) {
      if (onPlatform) return go("no row points at it; the platform folder holds this icon");
      if (catalogue.has(file.path)) return keep("still in the catalogue but missing from the platform folder: run sync-home-icons.mjs first");
      return go("no row points at it; not in the live catalogue (a card that no longer exists). ONLY COPY");
    }
    if (file.path.startsWith(`${PRODUCT_FOLDER}/`)) {
      return go(onPlatform ? "no row points at it; the platform folder has a file of this name" : "no row points at it. ONLY COPY");
    }
    return keep("not one of the two platform folders");
  });
}

export const BE_MIN = 2400;
export const BE_MAX = 2700;
export const BE_OFFSET = 543;

/** Every column of a resident's records a person can type a date into. `match` says how a row belongs to resident `:id`. */
export const DATE_COLUMNS = [
  { table: "residents", columns: ["intake_date", "age_estimated_on", "microchip_implanted_on"], match: "id = :id" },
  { table: "placement_history", columns: ["start_date", "end_date"], match: "resident_id = :id" },
  { table: "weight", columns: ["date"], match: "resident_id = :id" },
  { table: "clinic_visits", columns: ["appointment_date"], match: "resident_id = :id" },
  { table: "prescriptions", columns: ["start_date", "end_date"], match: "resident_id = :id" },
  { table: "immunization_records", columns: ["date_administered"], match: "resident_id = :id" },
  { table: "blood_tests", columns: ["date"], match: "resident_id = :id" },
  { table: "procedures", columns: ["date"], match: "resident_id = :id" },
  { table: "resident_diets", columns: ["start_date", "end_date"], match: "resident_id = :id" },
  { table: "adoption_updates", columns: ["received_on"], match: "resident_id = :id" },
  {
    table: "attachments",
    columns: ["date_taken", "sub_folder"],
    match:
      "(owner_type::text = 'resident' and owner_id = :id)" +
      " or (owner_type::text = 'blood_test' and owner_id in (select id from public.blood_tests where resident_id = :id))" +
      " or (owner_type::text = 'procedure' and owner_id in (select id from public.procedures where resident_id = :id))" +
      " or (owner_type::text = 'clinic_visit' and owner_id in (select id from public.clinic_visits where resident_id = :id))",
  },
];

/**
 * The corrected text of one stored value, or null when it is not Buddhist era. A date or timestamp starts "2569-"; an adoption
 * update's sub_folder is "25690715". 29 February becomes 28 February when the Gregorian year has none (`clamped`).
 */
export function correctValue(value) {
  if (typeof value !== "string") return null;
  const m = /^(\d{4})(-?)(\d{2})\2(\d{2})(.*)$/.exec(value);
  if (!m) return null;
  const [, year, sep, month, day, rest] = m;
  if (sep === "" && rest !== "") return null;
  const y = Number(year);
  if (y < BE_MIN || y >= BE_MAX) return null;
  const ce = y - BE_OFFSET;
  const last = new Date(Date.UTC(ce, Number(month), 0)).getUTCDate();
  const d = Math.min(Number(day), last);
  return { after: `${ce}${sep}${month}${sep}${String(d).padStart(2, "0")}${rest}`, clamped: d !== Number(day) };
}
