/**
 * What a delivery's money is, from delivery_money() (0530): the standing bill's lines, else the waiting card's typed prices.
 * A delivery recorded before 0530 has neither, and keeps its own amount and cost. Pure and client-safe.
 */
export type MoneyRow = {
  delivery_id: string;
  receipt_id: string;
  price: number | string | null;
  total: number | string | null;
  state: "billed" | "waiting" | null;
};

export type BillTotals = {
  amount: number | null;
  lines: number;
  unpricedLines: number;
  linesCost: number | null;
  difference: number | null;
  /** Where the invoice is: entered as a bill, waiting for someone with the Bills card, or nowhere. */
  state: "billed" | "waiting" | null;
};

const num = (v: number | string | null) => (v == null ? null : Number(v));

export function moneyTotals(rows: MoneyRow[]): BillTotals | null {
  const state = rows.find((r) => r.state)?.state ?? null;
  if (!state) return null;
  const amount = num(rows.find((r) => r.total != null)?.total ?? null);
  const priced = rows.filter((r) => r.price != null);
  const linesCost = priced.length ? Math.round(priced.reduce((a, r) => a + Number(r.price), 0) * 100) / 100 : null;
  const unpriced = rows.length - priced.length;
  return {
    amount,
    lines: rows.length,
    unpricedLines: unpriced,
    linesCost,
    difference: amount == null || linesCost == null || unpriced > 0 ? null : amount - linesCost,
    state,
  };
}
