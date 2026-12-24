import { getT } from "@/lib/i18n/get-t";
import { todayIso } from "@/lib/format";
import { requireRoute } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import type { LevelKey } from "@/lib/permissions/catalogue";
import { SUBJECT_KEYS, SUBJECTS, parseExplorer, type ExplorerTotals, type Subject } from "@/lib/explorer/spec";
import { ExplorerControls } from "./ExplorerControls";
import { ExplorerChart } from "./ExplorerChart";

/**
 * Management → Report explorer (#xprpt t2). The subject picker offers only subjects whose card the login holds (the card
 * explorer_totals() asks, from docs/decisions/2026-12-24-report-explorer-schema.md). Every choice is in the address.
 * Layout only: the database function refuses a subject without its card (42501) whatever this page draws.
 */
export default async function ExplorerPage(props: PageProps<"/management/explorer">) {
  const { supabase, perms } = await requireRoute("/management/explorer");
  const { t } = await getT();
  const c = t.management.explorer;
  const sp = await props.searchParams;
  const allowed = SUBJECT_KEYS.filter((s) => can(perms, SUBJECTS[s].activity as LevelKey, "read"));
  const state = parseExplorer(sp, allowed, todayIso());

  if (!state) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold text-foreground">{c.title}</h1>
        <p className="text-sm text-muted">{c.noSubjects}</p>
      </main>
    );
  }

  const { data, error } = await supabase.rpc("explorer_totals", {
    p_subject: state.subject,
    p_metric: state.metric,
    p_dimension: state.dimension,
    p_grain: state.grain,
    p_filters: [],
    p_from: state.from,
    p_to: state.to,
  });
  const totals = (data ?? null) as ExplorerTotals | null;
  const refused = error?.code === "42501";
  const leftOut = totals?.left_out ?? [];

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-foreground">{c.title}</h1>
        <p className="text-sm text-muted">{c.subtitle}</p>
      </div>
      <ExplorerControls state={state} subjects={allowed} />
      {refused ? (
        <p role="alert" className="text-sm text-danger">{c.refused(c.cardNames[SUBJECTS[state.subject as Subject].activity] ?? SUBJECTS[state.subject as Subject].activity)}</p>
      ) : error || !totals ? (
        <p role="alert" className="text-sm text-danger">{c.couldntLoad}</p>
      ) : (
        <>
          <p className="text-lg font-medium text-foreground tabular-nums">
            {c.total}: {Number(totals.total).toLocaleString("en-GB", { maximumFractionDigits: 2 })}
            <span className="ml-2 text-sm font-normal text-muted">({totals.row_count} {c.rows})</span>
          </p>
          <ExplorerChart
            chart={state.chart}
            buckets={totals.buckets.map((b) => ({ bucket: b.bucket, value: Number(b.value), count: b.count }))}
            label={c.chartLabel}
            empty={c.empty}
            valueHeading={c.metrics[state.metric] ?? state.metric}
          />
          <section className="rounded border border-border bg-surface px-4 py-3 text-sm text-muted" aria-label={c.leftOutTitle}>
            <h2 className="font-medium text-foreground">{c.leftOutTitle}</h2>
            {leftOut.length === 0 ? (
              <p>{c.leftOutNothing}</p>
            ) : (
              <ul className="list-disc pl-5">
                {leftOut.map((l) => (
                  <li key={l.reason}>{l.count} {c.leftOutReasons[l.reason] ?? l.reason}</li>
                ))}
              </ul>
            )}
            {state.subject === "expenses" && <p className="mt-1">{c.leftOutExpensesNote}</p>}
          </section>
        </>
      )}
    </main>
  );
}
