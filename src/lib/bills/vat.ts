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
