"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { loadBloodTrendValues } from "@/app/residents/[id]/blood-tests/actions";
import { ChevronDown, ChevronRight, LineChart, X } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { RangeMark } from "@/components/RangeMark";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatDate } from "@/lib/format";
import { buildTrends, type TrendLine, type TrendValue } from "@/lib/medical/blood-trends";
import type { BloodAnalyte } from "@/lib/medical/cbc";

// The chart library loads only when a value is tapped.
const BloodTrendChart = dynamic(() => import("@/components/BloodTrendChart").then((m) => m.BloodTrendChart));

/**
 * A resident's blood values side by side (#cbcch t5): one column per test date, newest first so the latest result is on
 * screen without scrolling on a phone. The standard CBC and chemistry lines first; everything else under a closed "More".
 */
export function BloodTrends({ residentId, tests }: { residentId: string; tests: { id: string; date: string }[] }) {
  const { t, locale } = useI18n();
  const s = t.bloodTests.trend;
  const names = t.bloodTests.cbc.analytes;
  const [shown, setShown] = useState(false);
  const [values, setValues] = useState<TrendValue[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const { dates, standard, more } = buildTrends(tests, values ?? []);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  // Closed to start (#pgfx2 t14); the values are read on first opening (t16).
  async function toggle() {
    setShown(!shown);
    if (shown || values) return;
    const result = await loadBloodTrendValues(residentId);
    if (result.ok) setValues(result.values);
    else setFailed(result.error);
  }

  const nameOf = (l: TrendLine) => names[l.analyte as BloodAnalyte] ?? l.printed_name ?? l.analyte;
  const title = (l: TrendLine) => (l.unit ? `${nameOf(l)} (${l.unit})` : nameOf(l));
  const line = [...standard, ...more].find((l) => l.key === picked);
  // A record with no standard line has nothing to show but the rest.
  const showMore = open || standard.length === 0;
  const sticky = "sticky left-0 z-10 bg-surface";

  const row = (l: TrendLine) => (
    <tr key={l.key} className="border-b border-border align-top">
      <th scope="row" className={`${sticky} w-24 min-w-24 max-w-24 break-words py-1 pr-2 text-left font-normal sm:w-36 sm:min-w-36 sm:max-w-36 sm:pr-3`}>
        {l.points.length > 0 ? (
          <button
            type="button"
            className="flex min-h-11 w-full items-center gap-1 text-left text-primary underline"
            aria-pressed={picked === l.key}
            aria-label={s.chartFor(title(l))}
            onClick={() => setPicked(picked === l.key ? null : l.key)}
          >
            <LineChart aria-hidden="true" className="hidden h-3.5 w-3.5 shrink-0 sm:block" />
            <span className="min-w-0 break-words">{nameOf(l)}</span>
          </button>
        ) : (
          <span className="flex min-h-11 items-center text-muted">{nameOf(l)}</span>
        )}
        {l.unit && <span className="block text-xs text-muted">{l.unit}</span>}
      </th>
      {dates.map((d) => (
        <td key={d} className="min-w-20 px-2 py-2 tabular-nums sm:min-w-28">
          {(l.cells[d] ?? []).map((p, i) => (
            <span key={i} className="flex flex-col">
              <span className={p.flag ? "font-semibold text-danger" : "text-foreground"}>
                {p.value === null ? p.value_text : `${p.qualifier ?? ""}${p.value}`}
              </span>
              {p.flag && <RangeMark flag={p.flag} />}
            </span>
          ))}
          {!l.cells[d] && <span className="text-muted">–</span>}
        </td>
      ))}
    </tr>
  );

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-surface p-4">
      <h2 className="font-medium text-foreground">
        <button type="button" aria-expanded={shown} onClick={() => void toggle()} className="flex min-h-11 w-full items-center gap-2 text-left">
          {shown ? <ChevronDown aria-hidden="true" className="h-4 w-4" /> : <ChevronRight aria-hidden="true" className="h-4 w-4" />}
          {s.heading}
        </button>
      </h2>
      {shown && failed && <p role="alert" className="text-sm text-danger">{failed}</p>}
      {shown && !failed && !values && <p role="status" className="text-sm text-muted">{t.common.loading}</p>}
      {shown && values && (
      <>
      <p className="text-xs text-muted">{s.hint}</p>
      <div className="max-w-full overflow-x-auto">
        <table className="border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted">
              <th scope="col" className={`${sticky} py-1 pr-3 font-medium`}>{s.value}</th>
              {dates.map((d) => (
                <th key={d} scope="col" className="whitespace-nowrap px-2 py-1 font-medium">{formatDate(d, locale)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {standard.map(row)}
            {showMore && more.map(row)}
          </tbody>
        </table>
      </div>
      {more.length > 0 && standard.length > 0 && (
        <div className="self-start">
          <ActionButton icon={open ? ChevronDown : ChevronRight} compact aria-expanded={open} onClick={() => setOpen(!open)}>
            {s.more(more.length)}
          </ActionButton>
        </div>
      )}
      {line && line.points.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-medium text-foreground">{title(line)}</h3>
            <ActionButton icon={X} compact onClick={() => setPicked(null)}>{t.common.close}</ActionButton>
          </div>
          <BloodTrendChart key={line.key} line={line} label={s.chartFor(title(line))} />
        </div>
      )}
      </>
      )}
    </section>
  );
}
