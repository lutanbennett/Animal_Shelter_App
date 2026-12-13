import { can, type Permissions } from "@/lib/permissions/can";

/**
 * The Bills page and its waiting queue open for a login that may record a receipt (bills.record) or enter bills
 * (bills.all, which also reviews the queue). The database asks the same question (can_use_bills_inbox, 0529). Pure and client-safe.
 */
export function canUseBills(perms: Permissions | null | undefined): boolean {
  if (!perms) return false;
  return can(perms, "bills.record") || can(perms, "bills.all");
}
