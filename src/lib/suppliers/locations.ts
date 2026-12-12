/**
 * A branch of a supplier (supplier_locations, 0510). Shared by the branches screen and the bill readers.
 * A branch's address, map link and phone are null to inherit the supplier's (read-time, never copied).
 */
export type SupplierLocation = {
  id: string;
  supplier_id: string;
  name: string;
  branch_code: string | null;
  suburb: string | null;
  address: string | null;
  map_url: string | null;
  phone: string | null;
  notes: string | null;
  archived_at: string | null;
  archive_reason: string | null;
};

export const LOCATION_COLUMNS = "id, supplier_id, name, branch_code, suburb, address, map_url, phone, notes, archived_at, archive_reason";

/** The embed every bill_accounts reader adds to its select. */
export const ACCOUNT_LOCATION_EMBED = "supplier_location:supplier_locations(supplier_id, name, branch_code, suburb, supplier:suppliers(name))";

export type AccountLocationEmbed = { supplier_id?: string; name: string; branch_code: string | null; suburb?: string | null; supplier: { name: string } | null } | null;

/**
 * What a picker reads. The suburb is how a person finds a branch, so it leads: "Pet Mart — San Sai", then the branch name
 * unless it only repeats the suburb, then the receipt code. With no suburb it reads as it always did: "Mr. D.I.Y., Rama 9 (0123)".
 */
export function branchLabel(supplierName: string, name: string, code: string | null, suburb?: string | null): string {
  const c = code && code.trim() ? ` (${code.trim()})` : "";
  const sub = suburb?.trim();
  if (!sub) return `${supplierName}, ${name}${c}`;
  const repeats = name.trim().toLowerCase() === sub.toLowerCase();
  return `${supplierName} — ${sub}${repeats ? "" : `, ${name}`}${c}`;
}


/**
 * The supplier part of a bill account's label: the matched branch when there is one, else the free text kept beside it
 * (docs/decisions/2026-12-09-supplier-locations-schema.md, decision 1). An unmatched account reads exactly as before.
 */
export function accountSupplierText(supplier: string, location: AccountLocationEmbed | undefined): string {
  if (location && location.supplier) return branchLabel(location.supplier.name, location.name, location.branch_code, location.suburb);
  return supplier;
}
