"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";
import { payerKey, type Payee } from "@/lib/bills/payer";

/** "Who paid": the shelter, or a person owed the money back. Drawn inside a bill form, which already asks bills.all. */
export function PayerSelect({ payees, value, onChange, className }: { payees: Payee[]; value: string; onChange: (v: string) => void; className: string }) {
  const { t } = useI18n();
  const r = t.repayPeople;
  return (
    <label className="flex min-w-0 flex-col gap-1 text-sm font-medium text-muted">
      {r.whoPaid}
      <select name="bill-payer" value={value} onChange={(e) => onChange(e.target.value)} className={className}>
        <option value="">{r.shelterPaid}</option>
        {/* Someone no longer current is offered only on a bill that already names them. */}
        {payees
          .filter((p) => p.current || payerKey(p.kind, p.id) === value)
          .map((p) => (
            <option key={payerKey(p.kind, p.id)} value={payerKey(p.kind, p.id)}>
              {p.kind === "user" ? p.name : r.contactName(p.name)}
            </option>
          ))}
      </select>
    </label>
  );
}
