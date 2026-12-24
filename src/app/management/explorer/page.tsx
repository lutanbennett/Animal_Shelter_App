import { getT } from "@/lib/i18n/get-t";
import { todayIso } from "@/lib/format";
import { requireRoute } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import type { LevelKey } from "@/lib/permissions/catalogue";
import Link from "next/link";
import { DRAWER_PAGE, SUBJECT_KEYS, SUBJECTS, bucketRange, explorerQuery, parseExplorer, type ExplorerRows, type ExplorerTotals, type Subject } from "@/lib/explorer/spec";
import { ExplorerDrawer } from "./ExplorerDrawer";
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
  const path = "/management/explorer";
  const links = {
    bills: can(perms, "bills.all" as LevelKey, "read"),
    residents: can(perms, "resident.record" as LevelKey, "read"),
    visits: can(perms, "medical.visits" as LevelKey, "read"),
  };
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

  const timeSel = state.sel && state.dimension === "time";
  const range = timeSel ? bucketRange(state.sel, state.grain, state.from, state.to) : { from: state.from, to: state.to };
  const selFilter = state.sel && !timeSel && state.dimension !== "none" ? [{ field: state.dimension, op: "eq", value: state.sel }] : [];
  async function siblings() {
    const dims = ["time", ...SUBJECTS[state!.subject].dimensions].filter((d) => d !== state!.dimension);
    return Promise.all(dims.map(async (d) => {
      const r = await supabase.rpc("explorer_totals", { p_subject: state!.subject, p_metric: state!.metric, p_dimension: d, p_grain: state!.grain, p_filters: selFilter, p_from: range.from, p_to: range.to });
      const tt = (r.data ?? null) as ExplorerTotals | null;
      return { dim: d, buckets: (tt?.buckets ?? []).map((b) => ({ bucket: b.bucket, value: Number(b.value), count: b.count })) };
    }));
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
  const sib = state.sel ? await siblings() : [];
  const totals = (data ?? null) as ExplorerTotals | null;
  let drawer: ExplorerRows | null = null;
  if (state.sel && !error) {
    const r = await supabase.rpc("explorer_rows", { p_subject: state.subject, p_metric: state.metric, p_dimension: state.dimension, p_grain: state.grain, p_bucket: state.sel, p_filters: [], p_from: state.from, p_to: state.to, p_limit: DRAWER_PAGE, p_offset: (state.page - 1) * DRAWER_PAGE });
    drawer = (r.data ?? null) as ExplorerRows | null;
  }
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
            state={state}
            selected={state.sel}
          />
          {state.sel && (
            <section aria-label={c.siblingsTitle(state.sel)} className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-base font-medium text-foreground">{c.siblingsTitle(state.sel)}</h2>
                <Link href={`${path}?${explorerQuery({ ...state, sel: "", page: 1 })}`} className="inline-flex min-h-11 items-center text-sm text-primary underline">{c.clearSelection}</Link>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {sib.map((s) => (
                  <div key={s.dim} className="min-w-0">
                    <h3 className="text-sm text-muted">{c.dimensions[s.dim] ?? s.dim}</h3>
                    <ExplorerChart chart={state.chart === "table" ? "table" : "bar"} buckets={s.buckets} label={c.dimensions[s.dim] ?? s.dim} empty={c.empty} valueHeading={c.metrics[state.metric] ?? state.metric} />
                  </div>
                ))}
              </div>
              {drawer && <ExplorerDrawer state={state} drawer={drawer} links={links} />}
            </section>
          )}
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
