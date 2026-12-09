import { can, type Permissions } from "@/lib/permissions/can";
import type { ImportSheet } from "./sheets";

/**
 * What each sheet asks, written as the sheet's own table policy asks it (zones_insert_perm and enclosures_insert_perm: facility.enclosures;
 * residents via record_intake: resident.register; contacts_insert_perm: contacts.add; placement_history_insert_perm: placement.move for a
 * move, placement.rehome for Foster and Adopt). Never a role, and no card of its own: a spreadsheet adds nothing a person could not type.
 * The page, the template download and the action all call canImportSheet, so they cannot disagree. Placements open for whoever may
 * move OR rehome; each ROW is then asked for its own kind (Catalogue.may). Pure and client-safe.
 */
export function canImportSheet(perms: Permissions | null | undefined, sheet: ImportSheet): boolean {
  switch (sheet) {
    case "zones":
    case "enclosures":
      return can(perms, "facility.enclosures");
    case "residents":
      return can(perms, "resident.register");
    case "contacts":
      return can(perms, "contacts.add");
    case "placements":
      return can(perms, "placement.move") || can(perms, "placement.rehome");
  }
}
