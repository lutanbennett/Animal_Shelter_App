/**
 * Archive for the four medical record types (0124, backlog DB-6): weight,
 * prescriptions, clinic visits and immunization records. One flavour of
 * archive, the same as contacts' (0075): Archive with an optional reason,
 * Restore, and a Show archived toggle.
 *
 * Plain data with no imports so client components can use it.
 */
export const MEDICAL_ARCHIVE_KINDS = ["weight", "prescription", "visit", "immunization", "procedure"] as const;
export type MedicalArchiveKind = (typeof MEDICAL_ARCHIVE_KINDS)[number];

export function isMedicalArchiveKind(value: unknown): value is MedicalArchiveKind {
  return (MEDICAL_ARCHIVE_KINDS as readonly string[]).includes(value as string);
}

export const MEDICAL_ARCHIVE_TABLES = {
  weight: "weight",
  prescription: "prescriptions",
  visit: "clinic_visits",
  immunization: "immunization_records",
  procedure: "procedures",
} as const satisfies Record<MedicalArchiveKind, string>;

/** The pages that list each kind, for revalidation. */
export const MEDICAL_ARCHIVE_SECTIONS = {
  weight: ["weight"],
  prescription: ["prescriptions"],
  visit: ["clinic-visits", "weight", "prescriptions"],
  immunization: ["immunizations"],
  procedure: ["procedures"],
} as const satisfies Record<MedicalArchiveKind, readonly string[]>;

/**
 * Who is offered Archive is `can(perms, "medical.archive")`
 * (docs/decisions/2026-10-02-medical-archive-roles.md): by default admin,
 * management and staff, on all four kinds; never a doctor, never a volunteer.
 * The predicate that said so, canArchiveMedical, is gone; its truth table is
 * in scripts/fixtures/legacy-predicates.json.
 *
 * Archive is an UPDATE, so the ceiling is what RLS lets each role update,
 * and a doctor could (their own clinic's visits and the prescriptions on them,
 * 0110). They are not offered it because the archive is one-way for them:
 * 0124 drops an archived visit from current_clinic_resident_ids(), so the doctor
 * who archives a resident's only visit loses sight of the resident and
 * cannot restore it (found by scripts/check-medical-archive-card.mjs).
 * A volunteer cannot update any of the four.
 */
