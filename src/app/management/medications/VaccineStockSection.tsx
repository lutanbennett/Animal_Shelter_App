import { AlertTriangle } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import type { createClient } from "@/lib/supabase/server";
import type { Locale } from "@/lib/i18n/locales";
import { formatDate, todayIso } from "@/lib/format";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { readAllRows } from "@/lib/residents/paging";
import type { ForecastWindow } from "@/lib/management/forecast-window";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

type TypeRow = {
  id: string;
  name: string;
  labels: Labels;
  stock_on_hand: number | string | null;
  stock_counted_at: string | null;
};
type DueRow = { immunization_type_id: string };

/** Pages through a bounded read; the shelter has dozens of residents, not thousands. */
const LIMIT = 5000;

/**
 * Management → Medications, below the medicine cards: doses of each vaccine
 * due in the same windows, beside the doses held, with a warning where the
 * doses needed exceed them.
 *
 * Doses come from immunization_due_dates() (0183), the one place that works out
 * when a dose falls due; this adds nothing of its own to that arithmetic. See
 * docs/decisions/2026-10-11-vaccine-stock-forecast.md for the two cases it
 * leaves to this page: overdue doses (counted in every window, shown on their
 * own) and residents with no record of a vaccine (cannot be counted).
 */
export async function VaccineStockSection({
  supabase,
  windows,
  headings,
  t,
  locale,
  stocktaking,
}: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  windows: ForecastWindow[];
  headings: string[];
  t: Dictionary;
  locale: Locale;
  /** The medical Stocktaking switch. OFF: no doses are assumed held, and "Not counted" is not said. */
  stocktaking: boolean;
}) {
  const v = t.management.vaccines;
  const today = todayIso();

  const [typesResult, overdueResult, ...dueResults] = await Promise.all([
    supabase
      .from("immunization_types")
      .select("id, name, labels, stock_on_hand, stock_counted_at")
      .not("interval_months", "is", null)
      .order("name")
      .returns<TypeRow[]>(),
    // Overdue doses of animals still in care. vaccination_due already leaves out Deceased and Adopted,
    // so nothing is removed after the read; it is paged so the API's 1,000-row cut never applies (CR-44).
    readAllRows<{ immunization_type_id: string }>((from, to) =>
      supabase
        .from("vaccination_due")
        .select("resident_id, immunization_type_id")
        .lt("next_due_date", today)
        .order("resident_id")
        .order("immunization_type_id")
        .range(from, to),
    ).then(
      (data) => ({ data, error: null as { message: string } | null }),
      (e: unknown) => ({
        data: [] as { immunization_type_id: string }[],
        // eslint-disable-next-line local/no-raw-error-message -- wrapped as an error object; whoever shows it words it with dbErrorText()
        error: { message: e instanceof Error ? e.message : String(e) },
      }),
    ),
    ...windows.map(async (w) => {
      const { data, error } = await supabase
        .rpc("immunization_due_dates", { p_from: w.from, p_to: w.to })
        .limit(LIMIT);
      return { data: (data ?? []) as DueRow[], error };
    }),
  ]);

  const error =
    await dbErrorTextOrNull("management.medications.VaccineStockSection", typesResult.error ?? overdueResult.error ?? dueResults.find((r) => r.error)?.error);

  const overdueBy = new Map<string, number>();
  for (const row of overdueResult.data) {
    overdueBy.set(row.immunization_type_id, (overdueBy.get(row.immunization_type_id) ?? 0) + 1);
  }
  const dueBy = dueResults.map((r) => {
    const m = new Map<string, number>();
    for (const row of r.data) m.set(row.immunization_type_id, (m.get(row.immunization_type_id) ?? 0) + 1);
    return m;
  });

  const rows = (typesResult.data ?? []).map((type) => {
    const stock = !stocktaking ? 0 : type.stock_on_hand == null ? null : Number(type.stock_on_hand);
    const overdue = overdueBy.get(type.id) ?? 0;
    return {
      id: type.id,
      name: labelOr(type.labels, "name", locale, type.name),
      stock,
      countedAt: type.stock_counted_at,
      overdue,
      windows: dueBy.map((m) => {
        const due = m.get(type.id) ?? 0;
        const needed = overdue + due;
        return { due, needed, short: stock == null ? null : Math.max(0, needed - stock) };
      }),
    };
  });

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-semibold text-foreground">{v.title}</h2>
        <p className="text-sm text-muted">{v.intro}</p>
      </div>
      {error && (
        <p className="text-sm text-danger">
          {v.couldntLoad}: {error}
        </p>
      )}
      <div className="overflow-x-auto rounded border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface text-muted">
            <tr>
              <th className="px-4 py-2 font-medium">{v.vaccine}</th>
              <th className="px-4 py-2 font-medium">{v.onHand}</th>
              <th className="px-4 py-2 font-medium">{v.overdue}</th>
              {headings.map((h) => (
                <th key={h} className="px-4 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="px-4 py-2 text-foreground">{row.name}</td>
                <td className="px-4 py-2">
                  {!stocktaking ? (
                    <span className="text-muted">{t.management.stock.stocktakingOffShort}</span>
                  ) : row.stock == null ? (
                    <span className="text-muted">{v.notCounted}</span>
                  ) : (
                    <>
                      <span className="text-foreground">{row.stock}</span>
                      {row.countedAt && (
                        <span className="block text-xs text-muted">
                          {v.countedOn(formatDate(row.countedAt, locale))}
                        </span>
                      )}
                    </>
                  )}
                </td>
                <td className="px-4 py-2 text-foreground">{row.overdue}</td>
                {row.windows.map((w, i) => (
                  <td key={headings[i]} className="px-4 py-2">
                    <span className="text-foreground">{v.doses(w.needed)}</span>
                    {w.short != null && w.short > 0 && (
                      <span className="mt-1 flex items-center gap-1 text-xs font-medium text-warning">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        {v.short(w.short)}
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={3 + headings.length} className="px-4 py-6 text-center text-muted">
                  {v.none}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">{v.note}</p>
    </section>
  );
}
