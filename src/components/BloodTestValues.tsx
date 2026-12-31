"use client";

import { RangeMark } from "@/components/RangeMark";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { chartAnalyte } from "@/lib/blood-values/analytes";
import { PANEL_ANALYTES, rangeFlag, type BloodAnalyte } from "@/lib/medical/cbc";

export type BloodTestValueRow = {
  analyte: string;
  printed_name: string | null;
  value: number | null;
  qualifier: "<" | ">" | null;
  value_text: string | null;
  unit: string | null;
  range_low: number | null;
  range_high: number | null;
  range_text: string | null;
};

const order = (a: string) => {
  const i = (PANEL_ANALYTES as string[]).indexOf(chartAnalyte(a));
  return i < 0 ? PANEL_ANALYTES.length : i;
};

/** A blood test's saved values, standard lines first, anything outside its printed range marked. */
export function BloodTestValues({ values }: { values: BloodTestValueRow[] }) {
  const { t } = useI18n();
  if (values.length === 0) return null;
  const names = t.bloodTests.cbc.analytes;
  const sorted = [...values].sort((a, b) => order(a.analyte) - order(b.analyte));

  return (
    <dl className="flex max-w-xl flex-col text-sm">
      {sorted.map((v) => {
        const flag = rangeFlag(v, v.range_low, v.range_high);
        const range =
          v.range_text ??
          (v.range_low !== null || v.range_high !== null ? `${v.range_low ?? ""} – ${v.range_high ?? ""}` : null);
        return (
          <div key={`${v.analyte} ${v.unit ?? ""}`} className="flex flex-wrap items-baseline gap-x-3 border-b border-border py-1">
            <dt className="min-w-44 text-muted">{names[chartAnalyte(v.analyte) as BloodAnalyte] ?? v.printed_name ?? v.analyte}</dt>
            <dd className="flex flex-wrap items-baseline gap-x-3 text-foreground">
              <span className={flag ? "font-semibold text-danger" : ""}>
                {v.value === null ? v.value_text : `${v.qualifier ?? ""}${v.value}`} {v.unit}
              </span>
              {range && <span className="text-xs text-muted">({range})</span>}
              {flag && <RangeMark flag={flag} />}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
