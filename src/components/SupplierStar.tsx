"use client";

import { useState, useTransition } from "react";
import { Star } from "lucide-react";
import { setSupplierFavourite } from "@/app/management/suppliers/actions";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";

/** The shared favourite star (#spfav). Draw it only for a login holding suppliers.directory at edit: the database refuses anyone else. */
export function SupplierStar({ supplier, favourite, onChanged }: { supplier: { id: string; name: string }; favourite: boolean; onChanged?: (favourite: boolean) => void }) {
  const { t } = useI18n();
  const s = t.management.suppliers.picker;
  const call = useWriteCall();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const label = favourite ? s.unstar(supplier.name) : s.star(supplier.name);

  return (
    <span className="inline-flex shrink-0 flex-col items-center">
      <button
        type="button"
        data-picker-item
        aria-pressed={favourite}
        aria-label={label}
        title={label}
        disabled={isPending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await call((requestId) => setSupplierFavourite(supplier.id, !favourite, requestId));
            if (!result.ok) setError(result.error);
            else onChanged?.(!favourite);
          });
        }}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded text-muted hover:bg-surface-hover disabled:opacity-50"
      >
        <Star aria-hidden="true" className={`h-5 w-5 ${favourite ? "fill-current text-primary" : ""}`} />
      </button>
      {error && <span role="alert" className="max-w-40 text-xs text-danger">{error}</span>}
    </span>
  );
}
