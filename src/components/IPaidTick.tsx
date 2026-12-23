"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";

/** "I paid for this": a tick the person sees before saving, because it records money the shelter owes them (#whopd t4). */
export function IPaidTick({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  const { t } = useI18n();
  return (
    <label className="flex min-h-11 flex-wrap items-center gap-2 text-sm text-foreground">
      <input type="checkbox" name="bill-i-paid" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="font-medium">{t.repayPeople.iPaid}</span>
      {checked && <span className="text-muted">{t.repayPeople.iPaidOwed}</span>}
    </label>
  );
}
