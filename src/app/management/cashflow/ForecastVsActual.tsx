import { formatBaht, formatMonth } from "@/lib/format";
import { getT } from "@/lib/i18n/get-t";
import type { VsActualMonth } from "@/lib/management/forecast-vs-actual";
import { VS_ACTUAL_MONTHS } from "@/lib/management/forecast-vs-actual";

/** Forecast against billed, per complete past month (#9b0vq a). The page draws it only for a login holding reports.expenses. */
export async function ForecastVsActual({ months, error }: { months: VsActualMonth[]; error?: { source: "forecast" | "bills"; message: string } }) {
  const { t, locale, region } = await getT();
  const v = t.management.cashflow.vsActual;
  const baht = (n: number) => formatBaht(n, locale, region.currencyCode);
  return (
    <section className="flex flex-col gap-2" aria-labelledby="cashflow-vs-actual-heading">
      <h2 id="cashflow-vs-actual-heading" className="text-sm font-semibold text-foreground">
        {v.heading}
      </h2>
      {error ? (
        <p className="text-sm text-danger">
          {error.source === "forecast" ? v.couldntLoadForecast : v.couldntLoad}: {error.message}
        </p>
      ) : (
        <>
          <p className="text-xs text-muted">{v.note(VS_ACTUAL_MONTHS)}</p>
          <div className="overflow-x-auto rounded border border-border">
            <table className="w-full text-sm">
              <thead className="bg-surface text-left text-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">{v.month}</th>
                  <th className="px-3 py-2 text-right font-medium">{v.forecast}</th>
                  <th className="px-3 py-2 text-right font-medium">{v.billed}</th>
                  <th className="px-3 py-2 text-right font-medium">{v.difference}</th>
                </tr>
              </thead>
              <tbody>
                {months.map((m) => (
                  <tr key={m.month} className="border-t border-border">
                    <td className="px-3 py-2">{formatMonth(m.month, locale, true)}</td>
                    <td className="px-3 py-2 text-right">{m.forecast === null ? <span className="text-muted">{v.noForecast}</span> : baht(m.forecast)}</td>
                    <td className="px-3 py-2 text-right">{m.actual === null ? <span className="text-muted">{v.noBills}</span> : baht(m.actual)}</td>
                    <td className="px-3 py-2 text-right">{m.difference === null ? "–" : baht(m.difference)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
