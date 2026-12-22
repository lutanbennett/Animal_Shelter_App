"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatBahtExact } from "@/lib/format";
import type { BillTotals } from "@/lib/management/delivery-money";

/**
 * A delivery's invoice against its items added up (delivery_money, 0530), and where that invoice is. It informs and
 * never refuses: a shop's arithmetic, a discount or a delivery charge can be why it does not add up.
 */
export function BillTotalsLine({ totals }: { totals: BillTotals | null }) {
  const { t, locale, region } = useI18n();
  const b = t.deliveries.bill;
  if (!totals) return null;
  const baht = (n: number) => formatBahtExact(n, locale, region.currencyCode);
  const parts: string[] = [b.items(totals.lines)];
  if (totals.amount != null) parts.push(b.amount(baht(totals.amount)));
  if (totals.linesCost != null) parts.push(b.added(baht(totals.linesCost)));
  let verdict: string | null = null;
  let tone = "text-muted";
  if (totals.amount == null) verdict = b.noAmount;
  else if (totals.unpricedLines > 0) verdict = b.unpriced(totals.unpricedLines);
  else if (totals.difference != null) {
    const diff = Math.round(totals.difference * 100) / 100;
    if (diff === 0) {
      verdict = b.matches;
      tone = "text-success";
    } else {
      verdict = diff > 0 ? b.under(baht(diff)) : b.over(baht(-diff));
      tone = "text-warning";
    }
  }
  return (
    <p role="status" className="text-sm text-foreground">
      <span className="font-medium">{parts.join(" · ")}</span>
      {totals.state && <span className="ml-2 text-muted">{totals.state === "billed" ? b.stateBilled : b.stateWaiting}</span>}
      {verdict && <span className={`ml-2 ${tone}`}>{verdict}</span>}
    </p>
  );
}
