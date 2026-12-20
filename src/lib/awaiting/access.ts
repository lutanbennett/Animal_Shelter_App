import { can, type Permissions } from "@/lib/permissions/can";
import { canOpen, routeFor } from "@/lib/permissions/routes";

/**
 * Whether this login is offered the page: the route registry entry for /awaiting-documents, the same list the page guard reads
 * (requireRoute), so the two cannot disagree (#nodoc t47). The view `records_awaiting_document` is security_invoker, so the
 * database shows a login only the rows its cards read. Never a role.
 */
export function canOpenAwaiting(perms: Permissions | null | undefined): boolean {
  const route = routeFor("/awaiting-documents");
  return !!route && canOpen(perms, route);
}

export const AWAITING_TYPES = ["bill_typed", "bill_delivery", "bill_maintenance", "blood_test", "clinic_visit", "resident_photo"] as const;
export type AwaitingType = (typeof AWAITING_TYPES)[number];

export type AwaitingRow = {
  record_type: AwaitingType;
  record_id: string;
  record_date: string | null;
  amount: number | string | null;
  resident_id: string | null;
  subject: string | null;
};

/** Where a row's missing file is added, or null when this login may read the record but not act on it. Each asks the activity its own save asks. */
export function addLinkFor(perms: Permissions | null | undefined, row: AwaitingRow): string | null {
  switch (row.record_type) {
    case "bill_typed":
    case "bill_delivery":
    case "bill_maintenance":
      return can(perms, "bills.correct") && can(perms, "bills.all") ? `/bills/list?bill=${row.record_id}#bill-${row.record_id}` : null;
    case "blood_test":
      return can(perms, "medical.blood_tests") && can(perms, "resident.record", "read") && row.resident_id ? `/residents/${row.resident_id}/blood-tests#blood-test-${row.record_id}` : null;
    case "clinic_visit":
      return can(perms, "medical.visits") ? `/clinic-visits/${row.record_id}` : null;
    case "resident_photo":
      return can(perms, "photos.resident_add") && can(perms, "resident.record", "read") ? `/residents/${row.record_id}/photos` : null;
  }
}

export const PAGE_SIZE = 50;

/** Escape a search term for ilike. */
export const likeTerm = (s: string) => s.replace(/[\\%_,()]/g, (c) => "\\" + c);

export type AwaitingFilter = { type: string; from: string; to: string; q: string; page: number };

export function readFilter(p: Record<string, string | undefined>): AwaitingFilter {
  const iso = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
  const type = p.type === "bills" || (AWAITING_TYPES as readonly string[]).includes(p.type ?? "") ? (p.type as string) : "";
  return { type, from: iso(p.from), to: iso(p.to), q: (p.q ?? "").trim().slice(0, 60), page: Math.max(1, Number.parseInt(p.page ?? "1", 10) || 1) };
}
