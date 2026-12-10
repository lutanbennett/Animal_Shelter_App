"use client";

import { DateInput } from "@/components/DateInput";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { DATE_PRECISIONS, type DatePrecision } from "@/lib/bills/date-precision";

const inputClass =
  "rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/**
 * The date of a bill that may not be fully readable (#bdate): how well it can be read, then the part that is known. `value` is
 * YYYY-MM-DD for a day, YYYY-MM for a month, YYYY for a year; a card with nothing readable sends none and nothing is invented.
 * Presentation only: whether the person may file the bill is decided by the action that receives it.
 */
export function BillDateField({
  precision,
  value,
  onChange,
}: {
  precision: DatePrecision;
  value: string;
  onChange: (precision: DatePrecision, value: string) => void;
}) {
  const { t } = useI18n();
  const b = t.bills.page;
  const change = (next: DatePrecision) => {
    // Keep what is already typed: a full date narrows to its month or year, and none drops it.
    const day = value.slice(0, 10);
    onChange(next, next === "day" ? (precision === "day" ? value : "") : next === "month" ? day.slice(0, 7) : next === "year" ? day.slice(0, 4) : "");
  };
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm font-medium text-muted">
        {b.datePrecisionLabel}
        <select value={precision} onChange={(e) => change(e.target.value as DatePrecision)} className={`${inputClass} w-48`}>
          {DATE_PRECISIONS.map((p) => (
            <option key={p} value={p}>
              {b.datePrecision[p]}
            </option>
          ))}
        </select>
      </label>
      {precision === "day" && (
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {b.date}
          <DateInput value={value} onChange={(e) => onChange("day", e.target.value)} className={`${inputClass} w-44`} />
        </label>
      )}
      {precision === "month" && (
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {b.dateMonth}
          <input type="month" value={value} onChange={(e) => onChange("month", e.target.value)} className={`${inputClass} w-44`} />
        </label>
      )}
      {precision === "year" && (
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {b.dateYear}
          <input type="number" min={2000} max={2100} step={1} inputMode="numeric" value={value} onChange={(e) => onChange("year", e.target.value)} className={`${inputClass} w-28`} />
        </label>
      )}
      {precision === "none" && <p className="pb-2 text-sm text-muted">{b.dateNoneNote}</p>}
    </div>
  );
}
