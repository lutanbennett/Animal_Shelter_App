/**
 * One checked import row as the two arguments of save_bill(): one bill, one line (#bdsln step 8). Shared by Bills -> Import and
 * scripts/load-bills.mjs, so they write what the entry screen writes. Pure.
 */
import type { GoodRow } from "@/lib/bills/import";

/** A line split out of the description by the converter (#blimp t27): its words, and its figure or null (not priced). */
export type SplitLine = { description: string; amount: number | null; kindId?: string; depositBill?: string };

const satang = (n: number) => Math.round(n * 100);

/**
 * The VAT a receipt states, spread over split lines so they add up to it to the satang (save_bill() reconciles them with it):
 * each priced line takes its share of the bill, and what is left goes to the Unallocated remainder, or onto the last priced line
 * when there is no remainder. Returns one figure per line (null for an unpriced line) and the remainder's.
 */
export function spreadVat(lines: SplitLine[], total: number, vat: number) {
  // A Discount line carries its own minus share of the VAT (#bdisc t4, Lutan 2026-12-18), worked out as an item's is: its price times the
  // receipt's VAT over the sum of the lines that carry VAT. A Deposit-applied line (it names its deposit bill) carries none: that VAT sits on
  // the deposit's own bill. The base is the bill less the deposit lines, so the shares still add up to the VAT.
  const carries = (l: SplitLine) => l.amount != null && !(l.amount < 0 && l.depositBill);
  const base = total - lines.reduce((n, l) => n + (l.amount != null && l.amount < 0 && l.depositBill ? l.amount : 0), 0);
  const each = lines.map((l) => (!carries(l) || base <= 0 ? null : satang((l.amount! * vat) / base) / 100));
  const given = each.reduce<number>((n, v) => n + satang(v ?? 0), 0);
  const priced = lines.reduce((n, l) => n + satang(l.amount ?? 0), 0);
  let rest = satang(vat) - given;
  if (priced >= satang(total) || rest < 0) {
    // No remainder to carry it (or rounding gave out a satang too many): the last priced line absorbs the difference.
    const last = each.map((v, i) => (v == null ? -1 : i)).filter((i) => i >= 0).pop();
    if (last !== undefined) each[last] = (satang(each[last]!) + rest) / 100;
    rest = 0;
  }
  return { each, rest: rest / 100 };
}

export function billArgs(row: GoodRow, extra: { vat?: number | null; noName?: boolean; lines?: SplitLine[] } = {}) {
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
    // Only when the row has one: an absent key leaves a bill's number alone, and a bill never needs one (decision 2026-12-19-invoice-number-schema).
    ...(row.invoiceNumber ? { invoice_number: row.invoiceNumber } : {}),
    // WHERE THE STAMP IS DECIDED (#blimp t56, migration 0580), for both importers: a row that arrives with its photo has its invoice, so it is
    // not stamped; every other row is history (its invoice was never in our hands) and must never be chased on /awaiting-documents.
    ...(row.photoId ? {} : { no_invoice_reason: "history" }),
  };
  // Lines split out of the description: each keeps the row's kind and subject; a line with no figure carries no amount, and
  // save_bill() makes the Unallocated line for whatever the priced lines leave (#bdsln). Never on a remainder row: its lines
  // would need the animal or property nobody named.
  const split = extra.lines?.length && !row.remainder ? extra.lines : null;
  if (split) {
    const spread = vat == null ? null : spreadVat(split, row.amount, vat);
    const shortBy = satang(row.amount) - split.reduce((n, l) => n + satang(l.amount ?? 0), 0);
    const lines: Record<string, unknown>[] = split.map((l, i) => ({
      // The line's own cost type where the sheet gave one, the bill's where it did not (#blimp t51).
      kind_id: l.kindId ?? row.kindId,
      description: l.description,
      amount: l.amount,
      premises_id: row.placeId,
      account_id: row.route === "utility" || !row.supplierId ? row.accountId : null,
      covers_month: row.coversMonth,
      ...(spread && spread.each[i] != null ? { vat_applicable: true, vat_amount: spread.each[i] } : {}),
    }));
    if (spread && shortBy > 0) lines.push({ is_unallocated: true, vat_applicable: true, vat_amount: spread.rest });
    return { p_bill, p_lines: lines };
  }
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
