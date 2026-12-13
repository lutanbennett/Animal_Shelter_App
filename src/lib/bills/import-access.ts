import { can, type Permissions } from "@/lib/permissions/can";

/**
 * The import page is offered to a login that may save a bill: save_bill(), which writes every row, asks bills.all (#bdsln).
 * Pure and client-safe.
 */
export function canImportBills(perms: Permissions | null | undefined): boolean {
  return can(perms, "bills.all");
}
