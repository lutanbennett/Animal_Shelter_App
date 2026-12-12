/** Thai VAT is 7% on top of the net, so it is 7/107 of the gross. A CHECK shown beside the VAT box, never a rule: part-exempt grocery baskets (fresh food, rice) legitimately differ (0519). */
export function vatCheck(gross: string): number | null {
  const n = Number(gross.trim());
  if (!gross.trim() || !Number.isFinite(n) || n <= 0) return null;
  return Math.round(((n * 7) / 107) * 100) / 100;
}

/** Gross minus VAT, or null when either is not a usable figure. Never typed, never stored: net is always computed. */
export function netOf(gross: string, vat: string): number | null {
  const g = Number(gross.trim());
  const v = Number(vat.trim());
  if (!gross.trim() || !vat.trim() || !Number.isFinite(g) || !Number.isFinite(v) || v > g) return null;
  return Math.round((g - v) * 100) / 100;
}

// The bill screen's VAT arithmetic (#bdsln step 2). It mirrors save_bill() (0527), which has the last word.

const cents = (n: number) => Math.round(n * 100) / 100;

/** A line's VAT: a typed figure stands, otherwise 7/107 of the VAT-inclusive price; nothing when the line carries no VAT. */
export function lineVat(amount: number, applies: boolean, typed: number | null): number {
  if (!applies) return 0;
  return typed ?? cents((amount * 7) / 107);
}

/** How far the lines' VAT may differ from the receipt's figure: 1 baht or 0.5% of it, whichever is larger. */
export const vatAllowance = (header: number) => Math.max(1, header * 0.005);

export function vatReconciles(lines: number, header: number | null): boolean {
  return header == null || Math.abs(cents(lines - header)) <= vatAllowance(header) + 1e-9;
}

export type VatLine = { amount: number; applies: boolean };

/**
 * Lines typed without VAT add up to the total LESS the receipt's VAT. Returns the prices with VAT added to the lines that
 * carry it (any odd satang put on the last of them, so they reach the total), or null when that is not what happened.
 */
export function addVatOffer(lines: VatLine[], total: number, header: number | null): number[] | null {
  if (header == null || header <= 0 || !lines.some((l) => l.applies && l.amount > 0)) return null;
  const sum = cents(lines.reduce((a, l) => a + l.amount, 0));
  if (sum >= total || Math.abs(cents(total - header - sum)) > vatAllowance(header)) return null;
  const out = lines.map((l) => (l.applies ? cents((l.amount * 107) / 100) : l.amount));
  const rest = cents(total - out.reduce((a, b) => a + b, 0));
  if (Math.abs(rest) > vatAllowance(header)) return null;
  const last = lines.map((l) => l.applies && l.amount > 0).lastIndexOf(true);
  out[last] = cents(out[last] + rest);
  return out;
}
