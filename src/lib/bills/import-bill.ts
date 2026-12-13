/**
 * One checked import row as the two arguments of save_bill(): one bill, one line (#bdsln step 8). Shared by Bills -> Import and
 * scripts/load-bills.mjs, so they write what the entry screen writes. Pure.
 */
import type { GoodRow } from "@/lib/bills/import";

export function billArgs(row: GoodRow, extra: { vat?: number | null; noName?: boolean } = {}) {
  const vat = extra.vat ?? null;
  // A figure the receipt states is typed onto the line; otherwise the kind's preset applies, as on the bill screen.
  const vatFields = vat == null ? {} : { vat_applicable: true, vat_amount: vat };
  const p_bill = {
    supplier_id: row.supplierId,
    supplier_location_id: row.supplierLocationId,
    no_name_on_receipt: !row.supplierId && !!extra.noName,
    ...row.dateColumns,
    amount: row.amount,
    vat_amount: vat,
    note: row.note,
  };
  // A line that would need an animal or a property nobody named is left to save_bill's own Unallocated remainder, which may name neither.
  const p_lines = row.remainder
    ? vat == null
      ? []
      : [{ is_unallocated: true, ...vatFields }]
    : [
        {
          kind_id: row.kindId,
          amount: row.amount,
          premises_id: row.placeId,
          // The supplier is on the header. An account stays on the line for a utility, or when it names a supplier nobody has set up.
          account_id: row.route === "utility" || !row.supplierId ? row.accountId : null,
          covers_month: row.coversMonth,
          ...vatFields,
        },
      ];
  return { p_bill, p_lines };
}
