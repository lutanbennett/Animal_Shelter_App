/**
 * Which bill does a waiting payment slip most likely belong to? A pure rule, no database, so the screen and a later bulk run
 * (docs/decisions/2026-12-20-slip-match.md) call the same function. It only ever SUGGESTS: nothing is attached by it.
 *
 * Lutan's ladder (#bphfl t6), strongest first, always the SAME CALENDAR DAY:
 *   1. amount + day + supplier   2. amount + day   3. supplier + day with a DIFFERENT amount (flagged)
 * A slip resolved on a stronger rung takes its bill out of the pool before weaker rungs run, so one confident match settles its
 * neighbour; whatever still competes for the same bill is flagged and left to a person. The slip's date is its REAL bill_date: the
 * day a card was added is never a date (a same-day match against it would be a false match).
 */

export type SlipInput = { id: string; amount: string; date: string; payee: string };
export type BillInput = { id: string; date: string; amount: number; supplierId: string; hasSlip?: boolean };
export type PayeeInput = { name: string; supplierId: string | null; isProcessor: boolean };

export type SlipMatch =
  | { kind: "needs"; missing: "amount" | "date" | "both" }
  | { kind: "none" }
  | { kind: "matched"; rung: 1 | 2 | 3; billId: string; difference: number | null }
  | { kind: "flagged"; rung: 1 | 2 | 3; billIds: string[]; /** The OTHER waiting slips that want one of the same bills (#bphfl t18). */ slipIds: string[] };

/** "1.772.50" is 1,772.50, "2,134.00" is 2134, "1,765.50" is 1765.5. Null when nothing readable is left. */
export function parseAmount(text: string): number | null {
  const s = text.replace(/[^\d.,]/g, "");
  if (!/\d/.test(s)) return null;
  const last = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  let intPart = s;
  let frac = "";
  if (last >= 0) {
    const after = s.length - last - 1;
    const separators = (s.match(/[.,]/g) ?? []).length;
    // One or two digits after the last separator is a decimal part. Three digits is thousands (a baht amount), never a decimal.
    if (after === 1 || after === 2 || (after === 0 && separators === 1)) {
      intPart = s.slice(0, last);
      frac = s.slice(last + 1);
    }
  }
  const n = Number(intPart.replace(/[.,]/g, "") + (frac ? "." + frac : ""));
  return Number.isFinite(n) ? n : null;
}

const norm = (v: string) => v.trim().toLowerCase().replace(/\s+/g, " ");
const sameAmount = (a: number, b: number) => Math.abs(a - b) < 0.005;
const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));

/** The suppliers a typed payee name points to (it may be several), and whether the name is a payment processor. */
export function payeeSuppliers(payee: string, payees: PayeeInput[]): { suppliers: Set<string>; processor: boolean } {
  const key = norm(payee);
  const suppliers = new Set<string>();
  let processor = false;
  if (!key) return { suppliers, processor };
  for (const p of payees) {
    if (norm(p.name) !== key) continue;
    if (p.isProcessor) processor = true;
    else if (p.supplierId) suppliers.add(p.supplierId);
  }
  return { suppliers, processor };
}

type Work = { slip: SlipInput; amount: number; suppliers: Set<string> };

/** One result per slip id. Pass every waiting slip together, so slips that compete for one bill are seen to compete. */
export function matchSlips(slips: SlipInput[], bills: BillInput[], payees: PayeeInput[]): Record<string, SlipMatch> {
  const out: Record<string, SlipMatch> = {};
  const work: Work[] = [];
  for (const slip of slips) {
    const amount = parseAmount(slip.amount);
    const hasAmount = amount !== null && amount > 0;
    const hasDate = isDay(slip.date);
    if (!hasAmount || !hasDate) {
      out[slip.id] = { kind: "needs", missing: !hasAmount && !hasDate ? "both" : !hasAmount ? "amount" : "date" };
      continue;
    }
    work.push({ slip, amount, suppliers: payeeSuppliers(slip.payee, payees).suppliers });
  }
  const pool = new Map(bills.map((b) => [b.id, b]));
  let open = work.slice();

  // Resolve one rung to a fixed point: a slip with exactly one candidate that no other open slip also wants takes it.
  const rung = (n: 1 | 2 | 3, candidates: (w: Work, b: BillInput) => boolean) => {
    const flagged = new Map<string, string[]>();
    for (;;) {
      const cand = new Map<string, string[]>();
      for (const w of open) cand.set(w.slip.id, [...pool.values()].filter((b) => b.date === w.slip.date && candidates(w, b)).map((b) => b.id));
      const wanted = new Map<string, number>();
      for (const ids of cand.values()) for (const id of ids) wanted.set(id, (wanted.get(id) ?? 0) + 1);
      const settled = open.filter((w) => {
        const ids = cand.get(w.slip.id)!;
        return ids.length === 1 && wanted.get(ids[0]) === 1;
      });
      if (settled.length === 0) {
        for (const w of open) {
          const ids = cand.get(w.slip.id)!;
          if (ids.length) flagged.set(w.slip.id, ids);
        }
        break;
      }
      for (const w of settled) {
        const bill = pool.get(cand.get(w.slip.id)![0])!;
        out[w.slip.id] = { kind: "matched", rung: n, billId: bill.id, difference: n === 3 ? Math.round((w.amount - bill.amount) * 100) / 100 : null };
        pool.delete(bill.id);
      }
      const done = new Set(settled.map((w) => w.slip.id));
      open = open.filter((w) => !done.has(w.slip.id));
    }
    // What still competes is flagged and stays open for the weaker rungs only if it had no candidate here.
    for (const [id, ids] of flagged) {
      const others = [...flagged].filter(([o, oids]) => o !== id && oids.some((b) => ids.includes(b))).map(([o]) => o);
      out[id] = { kind: "flagged", rung: n, billIds: ids, slipIds: others };
    }
    open = open.filter((w) => !flagged.has(w.slip.id));
  };

  rung(1, (w, b) => w.suppliers.size > 0 && w.suppliers.has(b.supplierId) && sameAmount(b.amount, w.amount));
  rung(2, (w, b) => sameAmount(b.amount, w.amount));
  rung(3, (w, b) => w.suppliers.size > 0 && w.suppliers.has(b.supplierId) && !sameAmount(b.amount, w.amount));
  for (const w of open) out[w.slip.id] = { kind: "none" };
  return out;
}
