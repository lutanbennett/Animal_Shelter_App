/**
 * The judgement a clinic-visit save makes, as pure functions (#wrtst t2). The actions keep the card check (can(...)) and the
 * database call; these decide what is acceptable and what to store. Each returns an error KEY into t.vetVisits.errors, never a
 * sentence, so the wording stays with the dictionary.
 */

export const VISIT_STATUSES = ["scheduled", "completed", "cancelled"] as const;

export type VisitErrorKey = "selectResident" | "clinicOrOnSite" | "enterDateTime" | "invalidDate" | "invalidStatus" | "notFound";

/** Trimmed text, blank as null: what 0074 promises is stored. */
export function trimOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export type NewVisitInput = {
  residentIds: string[];
  clinicId: string | null;
  onSite: boolean;
  appointmentDateLocal: unknown;
};

/** A booking needs a resident, a clinic or on-site, and a readable date and time. */
export function checkNewVisit(i: NewVisitInput): { ok: true; appointmentDate: Date } | { ok: false; key: VisitErrorKey } {
  if (i.residentIds.length === 0) return { ok: false, key: "selectResident" };
  if (!i.clinicId && !i.onSite) return { ok: false, key: "clinicOrOnSite" };
  if (typeof i.appointmentDateLocal !== "string" || !i.appointmentDateLocal) return { ok: false, key: "enterDateTime" };
  const appointmentDate = new Date(i.appointmentDateLocal);
  if (Number.isNaN(appointmentDate.getTime())) return { ok: false, key: "invalidDate" };
  return { ok: true, appointmentDate };
}

export type EditVisitInput = {
  visitId: string | null;
  residentId: string | null;
  costNotesOnly: boolean;
  clinicId: string | null;
  onSite: boolean;
  appointmentDateLocal: string | null;
  status: string | null;
};

/**
 * An edit. A deceased resident's visit (costNotesOnly, 0310) skips the clinic, date and status rules because only notes are
 * sent. Otherwise the status must be one of the three; an absent status means scheduled.
 */
export function checkEditVisit(
  i: EditVisitInput,
): { ok: true; visitId: string; residentId: string; appointmentDate: Date | null; status: string; clinicId: string | null } | { ok: false; key: VisitErrorKey } {
  if (!i.visitId || !i.residentId) return { ok: false, key: "notFound" };
  const clinicId = i.costNotesOnly ? null : i.clinicId;
  if (!i.costNotesOnly && !clinicId && !i.onSite) return { ok: false, key: "clinicOrOnSite" };
  if (!i.costNotesOnly && !i.appointmentDateLocal) return { ok: false, key: "enterDateTime" };
  const appointmentDate = new Date(i.appointmentDateLocal ?? "");
  if (!i.costNotesOnly && Number.isNaN(appointmentDate.getTime())) return { ok: false, key: "invalidDate" };
  const status = i.status ?? "scheduled";
  if (!i.costNotesOnly && !(VISIT_STATUSES as readonly string[]).includes(status)) return { ok: false, key: "invalidStatus" };
  return { ok: true, visitId: i.visitId, residentId: i.residentId, appointmentDate: Number.isNaN(appointmentDate.getTime()) ? null : appointmentDate, status, clinicId };
}
