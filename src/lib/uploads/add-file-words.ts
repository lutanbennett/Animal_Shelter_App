// The two things Add a file words for itself (#updct t7). Pure, so a test can hold them.
import { formatDate } from "../format.ts";
import type { Locale } from "../i18n/locales.ts";

/** A visit in the report's "Which clinic visit?" list: the date as a date, never the stored timestamp. */
export function visitLabel(visit: { appointment_date: string; reason: string | null }, locale: Locale): string {
  return `${formatDate(visit.appointment_date, locale)}${visit.reason ? " · " + visit.reason : ""}`;
}

/** Which sentence says a staged file was not filed: only a clinic report is filed on a visit. */
export function notFiledKey(chosenType: string, isBill: boolean): "stagedNotSavedBill" | "stagedNotFiled" | "stagedNotSavedPhoto" {
  return isBill ? "stagedNotSavedBill" : chosenType === "clinic_visit_report" ? "stagedNotFiled" : "stagedNotSavedPhoto";
}
