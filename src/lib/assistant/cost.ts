/**
 * "What does a 20 kg bag of dog food cost on average?" The sum, done by the
 * app and never by the model. One input row is one delivery (a stock receipt)
 * with what the bill lines pointing at it paid in all. The bill line's amount
 * is already net of any discount (the discount is the difference the bills
 * upload keeps out of the line), so the sum is money actually paid.
 *
 * Nothing is compulsory: a delivery with no pack size (`entered` null) still
 * counts towards the per-unit figure, and is counted out loud as left out of
 * the per-pack one.
 */

export type EnteredLot = { quantity: number; unit?: string | null; factor: number };

export type CostReceipt = {
  /** Baht paid for this delivery: the sum of its bill lines. */
  paid: number;
  /** Receipt quantity, in the item's base unit. */
  quantity: number;
  entered: EnteredLot[] | null;
  /** YYYY-MM-DD */
  date: string;
};

export type PackGroup = {
  /** Base units per pack. */
  size: number;
  packs: number;
  paid: number;
  /** Baht per pack. */
  average: number;
  purchases: number;
};

export type CostSummary = {
  /** Deliveries that carry a price. */
  purchases: number;
  from: string | null;
  to: string | null;
  /** Per pack size, most bought first. */
  packs: PackGroup[];
  /** Deliveries counted in `purchases` but not in `packs`: no pack size, or several sizes on one price. */
  leftOutOfPacks: number;
  /** Baht per base unit over every priced delivery, null when nothing was bought. */
  perUnit: number | null;
  units: number;
  paid: number;
};

const SAME = 1e-6;

/** The one pack size a delivery was entered in, or null when none or mixed. */
function packOf(r: CostReceipt): { size: number; packs: number } | null {
  const lots = r.entered;
  if (!lots || lots.length === 0) return null;
  const size = lots[0].factor;
  if (!(size > 0) || lots.some((l) => Math.abs(l.factor - size) > SAME)) return null;
  const packs = lots.reduce((n, l) => n + l.quantity, 0);
  return packs > 0 ? { size, packs } : null;
}

/** `packSize` (base units) keeps only that size in the per-pack list. */
export function averageCost(receipts: CostReceipt[], packSize: number | null = null): CostSummary {
  const priced = receipts.filter((r) => Number.isFinite(r.paid) && r.quantity > 0);
  const groups = new Map<number, PackGroup>();
  let leftOut = 0;
  for (const r of priced) {
    const p = packOf(r);
    if (!p) {
      leftOut += 1;
      continue;
    }
    const key = [...groups.keys()].find((k) => Math.abs(k - p.size) <= SAME) ?? p.size;
    const g = groups.get(key) ?? { size: key, packs: 0, paid: 0, average: 0, purchases: 0 };
    g.packs += p.packs;
    g.paid += r.paid;
    g.purchases += 1;
    groups.set(key, g);
  }
  let packs = [...groups.values()].map((g) => ({ ...g, average: g.paid / g.packs }));
  if (packSize !== null) packs = packs.filter((g) => Math.abs(g.size - packSize) <= SAME);
  packs.sort((a, b) => b.purchases - a.purchases || a.size - b.size);

  const paid = priced.reduce((n, r) => n + r.paid, 0);
  const units = priced.reduce((n, r) => n + r.quantity, 0);
  const dates = priced.map((r) => r.date).sort();
  return {
    purchases: priced.length,
    from: dates[0] ?? null,
    to: dates[dates.length - 1] ?? null,
    packs,
    leftOutOfPacks: leftOut,
    perUnit: units > 0 ? paid / units : null,
    units,
    paid,
  };
}
