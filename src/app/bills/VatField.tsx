"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";
import { netOf, vatCheck } from "@/lib/bills/vat";

const inputClass =
  "rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/** The VAT printed on the invoice. Gross is typed in the cost box and net is computed here, never typed. 7/107 is only a hint: it never fills or changes the box. */
export function VatField({ gross, value, onChange }: { gross: string; value: string; onChange: (v: string) => void }) {
  const { t } = useI18n();
  const b = t.bills.page;
  const hint = vatCheck(gross);
  const net = netOf(gross, value);
  return (
    <label className="flex flex-col gap-1 text-sm font-medium text-muted">
      {b.vat}
      <input type="number" min={0} step="0.01" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} className={`${inputClass} w-36`} />
      {net != null ? <span className="text-xs font-normal">{b.netOf(String(net))}</span> : hint != null && !value.trim() ? <span className="max-w-64 text-xs font-normal">{b.vatCheck(String(hint))}</span> : null}
    </label>
  );
}
