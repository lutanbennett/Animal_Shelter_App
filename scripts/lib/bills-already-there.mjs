// #bfind t4: compare each loaded row with the bills already in the shelter, so a reload cannot double a bill.
// Same supplier, day and amount is a QUESTION, not proof (three dogs at 2,100 each on one day are three real bills). Same animal as well
// is what proved the real doubles. So:
//   alreadyThere = same supplier + day + amount AND an animal both name (skipped, not loaded)
//   question     = same supplier + day + amount, animal different or missing on either side (listed, never silently skipped
//                  and never silently loaded: it is loaded only if the person re-runs with --load-questions).
// Existing = { supplier_id, bill_date, amount, animals: [resident_id] }. Voided bills are not passed in.
const satang = (n) => Math.round(Number(n) * 100);
export const animalsOf = (e) => [...new Set([e.visit?.resident_id, ...(e.moreVisits ?? []).map((v) => v.resident_id), ...(e.p_lines ?? []).map((l) => l.resident_id)].filter(Boolean))];
export function planAlreadyThere(entries, existing) {
  const key = (s, d, a) => `${s ?? ""}|${d}|${satang(a)}`;
  const by = new Map();
  for (const b of existing) {
    if (!b.bill_date) continue;
    const k = key(b.supplier_id, b.bill_date, b.amount);
    by.set(k, [...(by.get(k) ?? []), b]);
  }
  const alreadyThere = [], questions = [];
  entries.forEach((e, i) => {
    const p = e.p_bill;
    if (p.date_precision !== "day" || !p.bill_date) return;
    const same = by.get(key(p.supplier_id, p.bill_date, p.amount));
    if (!same) return;
    const mine = animalsOf(e);
    const proved = mine.length > 0 && same.some((b) => (b.animals ?? []).some((a) => mine.includes(a)));
    (proved ? alreadyThere : questions).push(i);
  });
  return { alreadyThere, questions };
}
