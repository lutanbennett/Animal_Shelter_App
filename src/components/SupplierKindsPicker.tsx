"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";
import type { SupplierKindOption } from "@/lib/suppliers/kinds";

/**
 * The kinds of bill a supplier issues (#skind), several at once. Drawn only on the supplier form and the supplier list's edit
 * row, whose actions ask suppliers.directory at edit. None ticked means the supplier is offered for every kind of bill.
 * Each box is named `kindIds`, so a plain form submits them.
 */
export function SupplierKindsPicker({ options, value, onChange }: { options: SupplierKindOption[]; value: string[]; onChange: (ids: string[]) => void }) {
  const { t } = useI18n();
  const s = t.management.suppliers.kinds;
  const chosen = options.filter((o) => value.includes(o.id)).map((o) => o.label);
  return (
    <details className="relative min-w-48 text-sm">
      <summary className="flex min-h-11 cursor-pointer items-center rounded border border-border bg-background px-3 py-2 text-foreground md:min-h-0">
        <span className="max-w-56 truncate">{chosen.length ? chosen.join(", ") : s.any}</span>
      </summary>
      <div className="mt-1 flex max-h-64 flex-col overflow-y-auto rounded border border-border bg-surface p-2">
        {options.map((o) => (
          <label key={o.id} className={`flex min-h-11 items-center gap-2 text-foreground md:min-h-8`} style={{ paddingLeft: `${o.depth * 1.25}rem` }}>
            <input
              type="checkbox"
              name="kindIds"
              value={o.id}
              checked={value.includes(o.id)}
              onChange={(e) => onChange(e.target.checked ? [...value, o.id] : value.filter((id) => id !== o.id))}
            />
            {o.label}
          </label>
        ))}
      </div>
    </details>
  );
}
