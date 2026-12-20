/** Pure half of the Admin held-files list (no imports, so tests can load it): what kind of thing a held row is. */
export type HeldListRow = { id: string; inbox: string; owner_type: string | null; owner_id: string | null; owner_name: string | null; file_name: string | null; size_bytes: number | string; uploaded_by: string | null; received_at: string; expires_at: string | null; last_error: string | null };

export type HeldKind = "bill_email" | "medical_email" | "clinic_visit" | "blood_test" | "procedure" | "maintenance_job" | "resident_photo" | "bill" | "bill_inbox" | "pending_photo" | "other";

const OWNER_KINDS = new Set<string>(["clinic_visit", "blood_test", "procedure", "maintenance_job", "resident_photo", "bill", "bill_inbox", "pending_photo"]);

export function heldKind(inbox: string, ownerType: string | null): HeldKind {
  if (ownerType && OWNER_KINDS.has(ownerType)) return ownerType as HeldKind;
  if (inbox === "bills") return "bill_email";
  if (inbox === "medical") return "medical_email";
  return "other";
}
