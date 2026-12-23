"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";
import { payerKey, type Payee } from "@/lib/bills/payer";

/** "Who paid": the shelter, or a person owed the money back. Drawn inside a bill form, which already asks bills.all. */
export function PayerSelect({ payees, value, onChange, className }: { payees: Payee[]; value: string; onChange: (v: string) => void; className: string }) {
  const { t } = useI18n();
  const r = t.repayPeople;
  // Someone not current (their "Can pay for things" is off, or they have left) is offered only on a bill that already names them.
  const shown = payees.filter((p) => p.current || payerKey(p.kind, p.id) === value);
  // Two people with one name show their emails, so the list can tell them apart.
  const sameName = (name: string) => shown.filter((p) => p.name.trim().toLowerCase() === name.trim().toLowerCase()).length > 1;
  return (
    <label className="flex min-w-0 flex-col gap-1 text-sm font-medium text-muted">
      {r.whoPaid}
      <select name="bill-payer" value={value} onChange={(e) => onChange(e.target.value)} className={className}>
        <option value="">{r.shelterPaid}</option>
        {shown.map((p) => (
          <option key={payerKey(p.kind, p.id)} value={payerKey(p.kind, p.id)}>
            {(p.kind === "user" ? p.name : r.contactName(p.name)) + (sameName(p.name) && p.email ? ` · ${p.email}` : "")}
          </option>
        ))}
      </select>
    </label>
  );
}
