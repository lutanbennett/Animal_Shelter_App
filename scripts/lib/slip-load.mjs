// The plan half of the bulk slip loader (#bphfl t10). Pure: rows in, a plan out. No file, network or database here, so it is tested on invented rows only.
// A matched slip (same day + amount, the t6 ladder, rungs 1 and 2) becomes a payment_slip file on that bill. Rung 3 and "possible" are never loaded:
// a slip on the wrong bill reads as proof, so those stay for a person.
import { classify, payeesFromBills } from "./slip-review.mjs";
import { normalizeSlipRef } from "../../src/lib/bills/slip-ref.ts";

/** The name tail that makes a no-reference slip findable again, so a second run skips it. */
export const slipTag = (md5) => `slip-${String(md5).slice(0, 10)}`;

/**
 * What a held reference means for THIS slip (#bphfl t10 review). holders = [{ file_name }] of every attachment carrying the reference.
 *   "there"  - this slip's own image is held (its tag is in a file name), or the reference is held only by files this loader did not tag
 *               (the app filed the same payment: a slip filed through the app has a reference and no tag).
 *   "second" - held only by loader-tagged files with a different tag: another image of the same payment. Load it, keeping both.
 *   "new"    - not held.
 */
export function refVerdict(holders, tag) {
  if (!holders.length) return "new";
  const tags = holders.map((h) => (String(h.file_name ?? "").match(/slip-[0-9a-f]{10}/) ?? [null])[0]);
  if (tags.includes(tag)) return "there";
  if (tags.some((t) => !t)) return "there";
  return "second";
}

/** heldRefs: Map of normalised reference -> [{ file_name }] (every file holding it) */
export function holdersByRef(rows) {
  const m = new Map();
  for (const r of rows) if (r.slip_ref) m.set(r.slip_ref, [...(m.get(r.slip_ref) ?? []), { file_name: r.file_name }]);
  return m;
}

/**
 * slips: as match-slips.mjs builds them ({ key, md5, amount, date, payee, note, bank, txn }); bills: { id, date, amount, supplierId, kind, place, desc, coversMonth }.
 * heldRefs: Map of normalised reference -> the files holding it (holdersByRef). heldTags: Set of slipTag()s already in file names.
 * Returns { loads, counts }; each load is { slip, billId, ref, keepBoth }.
 */
export function planSlipLoad({ slips, bills, heldRefs = new Map(), heldTags = new Set() }) {
  // Two images with one reference are NOT dropped (t16): classify would park them, so the reference is hidden from it and the rule is applied on write.
  // One payment photographed twice would make both want the same bill and the matcher would park both. So only the first image of a reference is matched;
  // the others take its bill (a person confirms, via slip_ref_both_reason).
  const firstOf = new Map();
  for (const s of slips) { const r = normalizeSlipRef(s.txn); if (r && !firstOf.has(r)) firstOf.set(r, s.md5); }
  const reps = slips.filter((s) => { const r = normalizeSlipRef(s.txn); return !r || firstOf.get(r) === s.md5; }).map((s) => ({ ...s, txn: "" }));
  const { rows: repRows } = classify({ slips: reps, bills, payees: payeesFromBills(bills, reps) });
  const byMd5 = new Map(repRows.map((r) => [r.slip.md5, r]));
  const rows = slips.map((s) => { const r = normalizeSlipRef(s.txn); const base = byMd5.get(r ? firstOf.get(r) : s.md5); return { ...base, slip: s }; });
  const counts = { slips: slips.length, matched: 0, unmatched: 0, alreadyThere: 0, noReference: 0, keptBothRefs: 0, billsWithTwoSlips: 0 };
  const loads = [];
  const seenRef = new Set();
  const perBill = new Map();
  const bySlip = new Map(slips.map((s) => [s.md5, s]));
  for (const r of rows) {
    if (r.place !== "matched" || r.rung > 2) { counts.unmatched++; continue; }
    const slip = bySlip.get(r.slip.md5);
    const ref = normalizeSlipRef(slip.txn);
    const verdict = ref ? refVerdict(heldRefs.get(ref) ?? [], slipTag(slip.md5)) : "new";
    if (verdict === "there" || heldTags.has(slipTag(slip.md5))) { counts.alreadyThere++; continue; }
    counts.matched++;
    if (!ref) counts.noReference++;
    const keepBoth = !!ref && (seenRef.has(ref) || verdict === "second");
    if (keepBoth) counts.keptBothRefs++;
    if (ref) seenRef.add(ref);
    perBill.set(r.billIds[0], (perBill.get(r.billIds[0]) ?? 0) + 1);
    loads.push({ slip, billId: r.billIds[0], ref, keepBoth });
  }
  counts.billsWithTwoSlips = [...perBill.values()].filter((n) => n > 1).length;
  return { loads, counts };
}
