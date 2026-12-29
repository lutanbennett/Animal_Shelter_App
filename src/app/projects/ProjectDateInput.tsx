"use client";

import { useState } from "react";
import { DateInput } from "@/components/DateInput";
import { formatMonth } from "@/lib/format";
import { useI18n } from "@/lib/i18n/I18nProvider";

/**
 * A project's date: a full day, or (#pjmon) only a month and year when nobody knows the day. Submits
 * `projectDate`, or `projectDatePrecision=month` with `projectMonth` and `projectYear`; the action reads either.
 * A saved month is never offered back as the 1st. The year is Gregorian in every language, as date inputs are.
 */
export function ProjectDateInput({
  defaultDate,
  defaultPrecision = "day",
  className,
}: {
  defaultDate?: string | null;
  defaultPrecision?: "day" | "month";
  className: string;
}) {
  const { t, locale } = useI18n();
  const info = t.projects.info;
  const [monthOnly, setMonthOnly] = useState(defaultPrecision === "month");
  const [year = "", month = ""] = (defaultDate ?? "").split("-");

  return (
    <div className="flex flex-col gap-1.5 text-xs font-medium text-muted">
      {monthOnly ? (
        <div className="flex gap-2">
          <input type="hidden" name="projectDatePrecision" value="month" />
          <label className="flex min-w-0 flex-1 flex-col gap-1">
            {info.month}
            <select name="projectMonth" required defaultValue={month} className={className}>
              <option value="" disabled>
                —
              </option>
              {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0")).map((m) => (
                <option key={m} value={m}>
                  {formatMonth(`2000-${m}-01`, locale)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex w-24 flex-col gap-1">
            {info.year}
            <input name="projectYear" type="number" required min={1900} max={2100} defaultValue={year} className={className} />
          </label>
        </div>
      ) : (
        <label className="flex flex-col gap-1">
          {info.date}
          <DateInput name="projectDate" required defaultValue={defaultPrecision === "month" ? "" : (defaultDate ?? "")} className={className} />
        </label>
      )}
      <label className="flex items-center gap-2 font-normal">
        <input type="checkbox" checked={monthOnly} onChange={(e) => setMonthOnly(e.target.checked)} className="h-4 w-4 accent-primary" />
        {info.monthOnly}
      </label>
    </div>
  );
}
