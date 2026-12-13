import { can, type Permissions } from "@/lib/permissions/can";
import { canUseBills } from "@/lib/bills/access";
import { photoCategoriesFor, type PhotoCategory } from "@/lib/google/drive-client";

/**
 * The upload centre's document types (docs/decisions/2026-12-04-upload-centre-schema.md). The type is a VALUE that flows through
 * the sheet and into document_uploads.chosen_type; it is never implied by which button was pressed, so a model can later supply
 * the same value with a confidence beside it (suggestDocumentType, in upload-centre-actions.ts, is where that insertion goes).
 */
export const DOCUMENT_TYPES = [
  "general_bill",
  "utility_bill",
  "maintenance_bill",
  "stock_receipt",
  "blood_work",
  "clinic_visit_report",
  "resident_photo",
  "shelter_photo",
] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

/** Types the sheet offers. One receipt type (general_bill) since 0529: every receipt goes to the same queue for review (blood work and a clinic report need a resident, so they are offered on a resident's screen). */
export const OFFERABLE_TYPES: readonly DocumentType[] = [
  "general_bill",
  "blood_work",
  "clinic_visit_report",
  "resident_photo",
  "shelter_photo",
];

export const BILL_TYPES: readonly DocumentType[] = ["general_bill", "utility_bill", "maintenance_bill", "stock_receipt"];

/** Needs the resident the person is looking at; offered only from that resident's own screen. */
export const RESIDENT_TYPES: readonly DocumentType[] = ["blood_work", "clinic_visit_report", "resident_photo", "shelter_photo"];

/**
 * Types filed by reference from a STAGED file (uploaded once before the pick): all eight now. Each activity's own old route and
 * control also stay live (Lutan, 2026-12-05: nothing is removed until the shelter has tried the new door).
 */
export const STAGED_TYPES: readonly DocumentType[] = [...DOCUMENT_TYPES];

export function isDocumentType(v: unknown): v is DocumentType {
  return typeof v === "string" && (DOCUMENT_TYPES as readonly string[]).includes(v);
}

/**
 * The types this login's cards let it file: the activity each type's own route or action asks, never a guess from a label
 * (the table in the schema decision, and the 0480 policies repeat the same activities). `onResident` is whether the person is
 * on a resident's screen. Nothing here grants anything; the route and the database still decide.
 */
export function offeredTypes(perms: Permissions | null, onResident: boolean): DocumentType[] {
  if (!perms) return [];
  return OFFERABLE_TYPES.filter((type) => {
    switch (type) {
      case "general_bill":
        return canUseBills(perms);
      case "utility_bill":
        return can(perms, "bills.utilities");
      case "maintenance_bill":
        return can(perms, "maintenance.bills");
      case "stock_receipt":
        return can(perms, "stock.delivery");
      case "blood_work":
        return onResident && can(perms, "medical.blood_tests");
      case "clinic_visit_report":
        return onResident && can(perms, "medical.visits", "edit");
      case "resident_photo":
        return onResident && can(perms, "photos.resident_add") && photoCategoriesFor(perms).length > 0;
      case "shelter_photo":
        return onResident && can(perms, "photos.shelter_add") && photoCategoriesFor(perms).includes("Shelter");
      default:
        return false;
    }
  });
}

/** Whether the login could be offered anything at all, from anywhere: decides if the floating control is drawn. */
export function mayUploadAnything(perms: Permissions | null): boolean {
  return offeredTypes(perms, true).length > 0;
}

export function residentPhotoFolders(perms: Permissions | null): readonly PhotoCategory[] {
  return can(perms, "photos.resident_add") ? photoCategoriesFor(perms) : [];
}
