// The plan half of the bulk slip loader (#bphfl t10). Pure: rows in, a plan out. No file, network or database here, so it is tested on invented rows only.
// A matched slip (same day + amount, the t6 ladder, rungs 1 and 2) becomes a payment_slip file on that bill. Rung 3 and "possible" are never loaded:
// a slip on the wrong bill reads as proof, so those stay for a person.
import { classify, payeesFromBills } from "./slip-review.mjs";
import { normalizeSlipRef } from "../../src/lib/bills/slip-ref.ts";

/** The name tail that makes a no-reference slip findable again, so a second run skips it. */
export const slipTag = (md5) => `slip-${String(md5).slice(0, 10)}`;

/**
 * slips: as match-slips.mjs builds them ({ key, md5, amount, date, payee, note, bank, txn }); bills: { id, date, amount, supplierId, kind, place, desc, coversMonth }.
 * heldRefs: Set of normalised references already in the shelter. heldTags: Set of slipTag()s already in file names.
 * Returns { loads, counts }; each load is { slip, billId, ref, keepBoth }.
 */
export function planSlipLoad({ slips, bills, heldRefs = new Set(), heldTags = new Set() }) {
  // Two images with one reference are NOT dropped (t16): classify would park them, so the reference is hidden from it and the rule is applied on write.
  const blind = slips.map((s) => ({ ...s, txn: "" }));
  const { rows } = classify({ slips: blind, bills, payees: payeesFromBills(bills, blind) });
  const counts = { slips: slips.length, matched: 0, unmatched: 0, alreadyThere: 0, noReference: 0, keptBothRefs: 0, billsWithTwoSlips: 0 };
  const loads = [];
  const seenRef = new Set();
  const perBill = new Map();
  const bySlip = new Map(slips.map((s) => [s.md5, s]));
  for (const r of rows) {
    if (r.place !== "matched" || r.rung > 2) { counts.unmatched++; continue; }
    const slip = bySlip.get(r.slip.md5);
    const ref = normalizeSlipRef(slip.txn);
    if ((ref && heldRefs.has(ref)) || heldTags.has(slipTag(slip.md5))) { counts.alreadyThere++; continue; }
    counts.matched++;
    if (!ref) counts.noReference++;
    const keepBoth = !!ref && seenRef.has(ref);
    if (keepBoth) counts.keptBothRefs++;
    if (ref) seenRef.add(ref);
    perBill.set(r.billIds[0], (perBill.get(r.billIds[0]) ?? 0) + 1);
    loads.push({ slip, billId: r.billIds[0], ref, keepBoth });
  }
  counts.billsWithTwoSlips = [...perBill.values()].filter((n) => n > 1).length;
  return { loads, counts };
}
