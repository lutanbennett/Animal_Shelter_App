"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";

/** Outside the normal range: an arrow and a word as well as the colour. */
export function RangeMark({ flag }: { flag: "low" | "high" }) {
  const { t } = useI18n();
  return (
    <span className="whitespace-nowrap text-xs font-semibold text-danger">
      {flag === "low" ? `▼ ${t.bloodTests.cbc.belowRange}` : `▲ ${t.bloodTests.cbc.aboveRange}`}
    </span>
  );
}
